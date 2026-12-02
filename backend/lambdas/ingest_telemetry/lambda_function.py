"""AgroTrack - ingest_telemetry

Recibe las mediciones que envia cada nodo ESP32 (HTTPS POST) y las guarda en
DynamoDB.

Ruta:  POST /data   (API Gateway, integracion proxy de Lambda)

Variables de entorno:
  TELEMETRY_TABLE  (obligatoria) tabla de telemetria. PK "id" (String).
  DEVICE_API_KEY   (opcional)    si se define, el nodo debe enviar el mismo
                                 valor en el encabezado X-Device-Token.
  ALLOWED_ORIGIN   (opcional)    origen permitido para CORS. Por defecto "*".

Respuestas: 201 guardado, 400 datos invalidos, 401 token ausente o incorrecto,
500 error al escribir en DynamoDB.
"""
import base64
import hmac
import json
import os
from decimal import Decimal

import boto3
from botocore.exceptions import ClientError

TABLE_NAME = os.environ["TELEMETRY_TABLE"]
DEVICE_API_KEY = os.environ.get("DEVICE_API_KEY", "")
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")

table = boto3.resource("dynamodb").Table(TABLE_NAME)

TEXTOS = ("device_id", "shipment_id", "timestamp")
NUMERICOS = ("temperature_c", "humidity_pct", "latitude", "longitude", "speed_kmh")

CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type,X-Device-Token",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
}


def responder(status, cuerpo):
    return {"statusCode": status, "headers": CORS_HEADERS, "body": json.dumps(cuerpo)}


def leer_body(event):
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode("utf-8")
    # DynamoDB no acepta float: los decimales se leen como Decimal
    return json.loads(raw, parse_float=Decimal)


def token_valido(event):
    if not DEVICE_API_KEY:
        return True
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    recibido = headers.get("x-device-token", "")
    return bool(recibido) and hmac.compare_digest(recibido, DEVICE_API_KEY)


def validar(data):
    """Devuelve un mensaje de error o None si la medicion es valida."""
    if not isinstance(data, dict):
        return "Se esperaba un objeto JSON"
    for campo in TEXTOS:
        if not isinstance(data.get(campo), str) or not data[campo].strip():
            return f"Falta o es invalido: {campo}"
    for campo in NUMERICOS:
        valor = data.get(campo)
        if isinstance(valor, bool) or not isinstance(valor, (int, Decimal)):
            return f"Falta o es invalido: {campo}"
    if not (-90 <= data["latitude"] <= 90 and -180 <= data["longitude"] <= 180):
        return "Coordenadas fuera de rango"
    if not (0 <= data["humidity_pct"] <= 100):
        return "Humedad fuera de rango"
    if not (-40 <= data["temperature_c"] <= 125):
        return "Temperatura fuera del rango del sensor"
    if data["speed_kmh"] < 0:
        return "Velocidad invalida"
    return None


def lambda_handler(event, context):
    metodo = (event.get("httpMethod")
              or event.get("requestContext", {}).get("http", {}).get("method", "")).upper()
    if metodo == "OPTIONS":
        return responder(200, {"ok": True})

    if not token_valido(event):
        return responder(401, {"error": "Token de dispositivo ausente o incorrecto"})

    try:
        data = leer_body(event)
    except (json.JSONDecodeError, UnicodeDecodeError, ValueError):
        return responder(400, {"error": "JSON invalido"})

    error = validar(data)
    if error:
        return responder(400, {"error": error})

    # La clave "id" combina dispositivo y hora de la lectura: es unica por
    # medicion y un reintento del mismo mensaje no crea un duplicado.
    item = {"id": f'{data["device_id"]}#{data["timestamp"]}'}
    item.update({k: data[k] for k in TEXTOS + NUMERICOS})

    try:
        table.put_item(Item=item)
    except ClientError as e:
        print("Error DynamoDB:", e.response.get("Error", {}).get("Code"))
        return responder(500, {"error": "No se pudo guardar la medicion"})

    return responder(201, {"ok": True, "id": item["id"]})
