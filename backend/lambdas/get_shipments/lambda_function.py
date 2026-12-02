"""AgroTrack - get_shipments

Gestion de envios agricolas (rutas) que consume el frontend.

Rutas (HTTP API, payload 2.0):
  GET   /shipments              lista de envios con su ultima medicion
  POST  /shipments              registra un envio
  GET   /shipments/{id}         detalle de un envio
  PATCH /shipments/{id}/status  cambia estado, rangos u observaciones

Variables de entorno:
  SHIPMENTS_TABLE  (obligatoria) tabla de envios: PK shipment_id, SK device_id
  TELEMETRY_TABLE  (obligatoria) tabla de telemetria
  TELEMETRY_INDEX  (obligatoria) GSI con shipment_id (PK) + timestamp (SK)
  ALLOWED_ORIGIN   (opcional)    origen permitido para CORS. Por defecto "*".
"""
import json
import os
import re
from datetime import datetime, timezone
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

ddb = boto3.resource("dynamodb")
T_SHIP = ddb.Table(os.environ["SHIPMENTS_TABLE"])
T_TELE = ddb.Table(os.environ["TELEMETRY_TABLE"])
TELE_INDEX = os.environ["TELEMETRY_INDEX"]
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")

ESTADOS = {"EN_TRANSITO", "ENTREGADO", "CANCELADO", "EN_REVISION"}
LEGACY_STATUS = {"en ruta": "EN_TRANSITO", "en transito": "EN_TRANSITO", "entregado": "ENTREGADO",
                 "cancelado": "CANCELADO", "en revision": "EN_REVISION"}
ID_RE = re.compile(r"^[A-Za-z0-9_\-]{3,40}$")
RANGOS = ("temp_min", "temp_max", "hum_min", "hum_max")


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
            "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
        },
        "body": json.dumps(body, default=_json, ensure_ascii=False),
    }


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def normalize(item):
    s = str(item.get("status", "EN_TRANSITO"))
    item["status"] = s if s in ESTADOS else LEGACY_STATUS.get(s.strip().lower(), "EN_REVISION")
    return item


def get_shipment(sid):
    r = T_SHIP.query(KeyConditionExpression=Key("shipment_id").eq(sid), Limit=1)
    items = r.get("Items", [])
    return normalize(items[0]) if items else None


def latest(sid):
    """Ultima medicion del envio (se muestra en la lista del dashboard)."""
    r = T_TELE.query(IndexName=TELE_INDEX, KeyConditionExpression=Key("shipment_id").eq(sid),
                     ScanIndexForward=False, Limit=1)
    items = r.get("Items", [])
    return items[0] if items else None


def to_dec(v, name):
    try:
        return Decimal(str(float(v)))
    except (TypeError, ValueError):
        raise ValueError(f"'{name}' debe ser numerico")


def parse_body(event):
    try:
        b = json.loads(event.get("body") or "{}")
    except json.JSONDecodeError:
        raise ValueError("JSON invalido")
    if not isinstance(b, dict):
        raise ValueError("Se esperaba un objeto JSON")
    return b


def validar_rangos(b, out):
    for k in RANGOS:
        if k in b and b[k] not in (None, ""):
            out[k] = to_dec(b[k], k)
    if "temp_min" in out and "temp_max" in out and out["temp_min"] >= out["temp_max"]:
        raise ValueError("temp_min debe ser menor que temp_max")
    if "hum_min" in out and "hum_max" in out and out["hum_min"] >= out["hum_max"]:
        raise ValueError("hum_min debe ser menor que hum_max")
    for k in ("hum_min", "hum_max"):
        if k in out and not (0 <= out[k] <= 100):
            raise ValueError(f"{k} debe estar entre 0 y 100")


def list_shipments():
    items, kw = [], {}
    while True:
        r = T_SHIP.scan(**kw)
        items += r.get("Items", [])
        if "LastEvaluatedKey" not in r:
            break
        kw["ExclusiveStartKey"] = r["LastEvaluatedKey"]
    for it in items:
        normalize(it)
        it["latest"] = latest(it["shipment_id"])
    items.sort(key=lambda x: x.get("registro_creado_en", ""), reverse=True)
    return resp(200, items)


def create_shipment(event):
    b = parse_body(event)
    req = {"shipment_id": "Identificador de envio", "producto": "Producto agricola",
           "origen": "Origen", "destino": "Destino", "device_id": "Dispositivo IoT"}
    falt = [v for k, v in req.items() if not str(b.get(k, "")).strip()]
    if falt:
        raise ValueError("Campos obligatorios: " + ", ".join(falt))
    sid, dev = b["shipment_id"].strip(), b["device_id"].strip()
    if not ID_RE.match(sid) or not ID_RE.match(dev):
        raise ValueError("shipment_id/device_id solo admiten letras, numeros, '-' y '_' (3-40)")
    item = {"shipment_id": sid, "device_id": dev, "producto": b["producto"].strip()[:80],
            "origen": b["origen"].strip()[:80], "destino": b["destino"].strip()[:80],
            "status": "EN_TRANSITO", "observaciones": str(b.get("observaciones", "")).strip()[:500],
            "registro_creado_en": now_iso(), "actualizado_en": now_iso()}
    validar_rangos(b, item)
    if not all(k in item for k in RANGOS):
        raise ValueError("Debe indicar temp_min, temp_max, hum_min y hum_max")
    if get_shipment(sid):
        return resp(409, {"error": f"El envio {sid} ya existe"})
    T_SHIP.put_item(Item=item)
    return resp(201, item)


def update_status(sid, event):
    cur = get_shipment(sid)
    if not cur:
        return resp(404, {"error": f"Envio {sid} no encontrado"})
    b = parse_body(event)
    upd = {}
    if "status" in b:
        if b["status"] not in ESTADOS:
            raise ValueError("status invalido. Use: " + ", ".join(sorted(ESTADOS)))
        upd["status"] = b["status"]
    validar_rangos({**{k: cur.get(k) for k in RANGOS if cur.get(k) is not None}, **b}, upd)
    for k in RANGOS:  # solo guardar rangos enviados en el body
        if k not in b:
            upd.pop(k, None)
    if "observaciones" in b:
        upd["observaciones"] = str(b["observaciones"]).strip()[:500]
    if not upd:
        raise ValueError("No hay campos para actualizar")
    upd["actualizado_en"] = now_iso()
    names = {f"#{k}": k for k in upd}
    vals = {f":{k}": v for k, v in upd.items()}
    r = T_SHIP.update_item(Key={"shipment_id": sid, "device_id": cur["device_id"]},
                           UpdateExpression="SET " + ", ".join(f"#{k} = :{k}" for k in upd),
                           ExpressionAttributeNames=names, ExpressionAttributeValues=vals,
                           ReturnValues="ALL_NEW")
    return resp(200, normalize(r["Attributes"]))


def lambda_handler(event, context):
    route = event.get("routeKey", "")
    sid = (event.get("pathParameters") or {}).get("id")
    try:
        if route.startswith("OPTIONS"):
            return resp(200, {"ok": True})
        if route == "GET /shipments":
            return list_shipments()
        if route == "POST /shipments":
            return create_shipment(event)
        if route == "GET /shipments/{id}":
            s = get_shipment(sid)
            return resp(200, s) if s else resp(404, {"error": f"Envio {sid} no encontrado"})
        if route == "PATCH /shipments/{id}/status":
            return update_status(sid, event)
        return resp(404, {"error": f"Ruta no soportada: {route}"})
    except ValueError as e:
        return resp(400, {"error": str(e)})
    except ClientError as e:
        print("Error DynamoDB:", e.response.get("Error", {}).get("Code"))
        return resp(500, {"error": "Error al acceder a DynamoDB"})
