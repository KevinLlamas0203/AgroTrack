"""AgroTrack - get_telemetry

Consulta la telemetria de un envio para el mapa, las graficas y el monitoreo
en tiempo real del frontend.

Rutas (HTTP API, payload 2.0):
  GET /shipments/{id}/latest                ultima medicion del envio
  GET /shipments/{id}/telemetry?limit=500   historial en orden cronologico

Variables de entorno:
  TELEMETRY_TABLE  (obligatoria) tabla de telemetria
  TELEMETRY_INDEX  (obligatoria) GSI con shipment_id (PK) + timestamp (SK)
  ALLOWED_ORIGIN   (opcional)    origen permitido para CORS. Por defecto "*".
"""
import json
import os
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

T_TELE = boto3.resource("dynamodb").Table(os.environ["TELEMETRY_TABLE"])
TELE_INDEX = os.environ["TELEMETRY_INDEX"]
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")

LIMIT_DEFAULT, LIMIT_MAX = 500, 2000


def _json(o):
    if isinstance(o, Decimal):
        return int(o) if o == o.to_integral_value() else float(o)
    raise TypeError


def resp(code, body):
    return {
        "statusCode": code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Allow-Methods": "GET,OPTIONS",
        },
        "body": json.dumps(body, default=_json, ensure_ascii=False),
    }


def latest(sid):
    r = T_TELE.query(IndexName=TELE_INDEX, KeyConditionExpression=Key("shipment_id").eq(sid),
                     ScanIndexForward=False, Limit=1)
    items = r.get("Items", [])
    return items[0] if items else None


def telemetry(sid, limit):
    items, kw = [], {"IndexName": TELE_INDEX, "KeyConditionExpression": Key("shipment_id").eq(sid),
                     "ScanIndexForward": False}
    while len(items) < limit:
        r = T_TELE.query(**kw)
        items += r.get("Items", [])
        if "LastEvaluatedKey" not in r:
            break
        kw["ExclusiveStartKey"] = r["LastEvaluatedKey"]
    return list(reversed(items[:limit]))  # de la mas antigua a la mas reciente


def parse_limit(qs):
    try:
        return max(1, min(int(qs.get("limit", LIMIT_DEFAULT)), LIMIT_MAX))
    except (TypeError, ValueError):
        raise ValueError("limit debe ser un numero entero")


def lambda_handler(event, context):
    route = event.get("routeKey", "")
    sid = (event.get("pathParameters") or {}).get("id")
    qs = event.get("queryStringParameters") or {}
    try:
        if route.startswith("OPTIONS"):
            return resp(200, {"ok": True})
        if not sid:
            raise ValueError("Falta el identificador del envio")
        if route == "GET /shipments/{id}/latest":
            t = latest(sid)
            return resp(200, t) if t else resp(404, {"error": "Sin lecturas para este envio"})
        if route == "GET /shipments/{id}/telemetry":
            return resp(200, telemetry(sid, parse_limit(qs)))
        return resp(404, {"error": f"Ruta no soportada: {route}"})
    except ValueError as e:
        return resp(400, {"error": str(e)})
    except ClientError as e:
        print("Error DynamoDB:", e.response.get("Error", {}).get("Code"))
        return resp(500, {"error": "Error al acceder a DynamoDB"})
