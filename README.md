# AgroTrack · Monitoreo IoT de envíos agrícolas en AWS

![ESP32](https://img.shields.io/badge/ESP32-C%2B%2B-E7352C?logo=espressif&logoColor=white)
![PlatformIO](https://img.shields.io/badge/PlatformIO-firmware-F5822A?logo=platformio&logoColor=white)
![AWS Lambda](https://img.shields.io/badge/AWS%20Lambda-Python%203.12-FF9900?logo=awslambda&logoColor=white)
![API Gateway](https://img.shields.io/badge/API%20Gateway-HTTPS-FF4F8B?logo=amazonapigateway&logoColor=white)
![DynamoDB](https://img.shields.io/badge/DynamoDB-NoSQL-4053D6?logo=amazondynamodb&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Leaflet](https://img.shields.io/badge/Leaflet-mapas-199900?logo=leaflet&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Licencia MIT](https://img.shields.io/badge/licencia-MIT-green)

**AgroTrack** vigila la cadena de frío de productos agrícolas durante su traslado. Un nodo **ESP32** viaja con la carga, mide **temperatura y humedad** (SHT31) y **posición** (GPS) y las envía cada 60 segundos a una arquitectura **serverless en AWS**. Un panel web en **React + Leaflet** muestra en tiempo real la ubicación de cada envío, sus métricas y las **incidencias** cuando una lectura sale de los rangos de tolerancia del producto.

> **Demo:** https://d1nd77lq0vqkrb.cloudfront.net

---

## Arquitectura

```mermaid
flowchart LR
    A["Nodo ESP32<br/>SHT31 + GPS NEO-6M"] -- "HTTPS POST /data<br/>JSON cada 60 s" --> B["API Gateway<br/>(REST)"]
    B --> C["Lambda<br/>ingest_telemetry"]
    C --> D[("DynamoDB<br/>telemetría")]
    E["Frontend React + Leaflet<br/>S3 + CloudFront"] -- "HTTPS GET / POST / PATCH" --> F["API Gateway<br/>(HTTP API)"]
    F --> G["Lambda<br/>get_shipments"]
    F --> H["Lambda<br/>get_telemetry"]
    G --> I[("DynamoDB<br/>envíos")]
    G --> D
    H --> D
```

Flujo del dato: `ESP32 -> HTTPS/API Gateway -> AWS Lambda -> DynamoDB -> Frontend (React + Leaflet)`

| Capa | Servicio | Detalle |
|---|---|---|
| Dispositivo | ESP32 + SHT31 + GPS NEO-6M | JSON por HTTPS POST cada 60 s, reconexión Wi-Fi y validación del fix GPS |
| Ingesta | API Gateway (REST) + Lambda `ingest_telemetry` | Valida la medición y la guarda; un reintento no duplica (`id = device_id#timestamp`) |
| Consulta | API Gateway (HTTP API) + Lambdas `get_shipments` y `get_telemetry` | Envíos, última medición e historial |
| Datos | DynamoDB | Tabla de envíos (PK `shipment_id`, SK `device_id`) y de telemetría (PK `id`, GSI `shipment_id` + `timestamp`) |
| Web | S3 privado + CloudFront (OAC) | SPA de React servida por HTTPS |

---

## Estructura del proyecto

```
agrotrack-iot-aws/
├── .gitignore
├── LICENSE
├── README.md
├── backend/
│   ├── lambdas/
│   │   ├── ingest_telemetry/      # POST /data: guarda las mediciones del ESP32
│   │   ├── get_shipments/         # CRUD de envíos para el frontend
│   │   └── get_telemetry/         # última medición e historial de un envío
│   └── docs/
│       └── openapi-spec.json      # contrato de la API (OpenAPI 3.0)
├── frontend/
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.js
│   ├── public/
│   └── src/
│       ├── components/            # dashboard, mapa, envíos y comunes
│       ├── pages/                 # Home, Shipments, RegisterShipment, ShipmentDetail
│       ├── services/              # api.js (llamadas a API Gateway) y reglas de telemetría
│       ├── hooks/  router/  assets/
│       └── main.jsx
├── firmware/
│   ├── include/
│   │   ├── config.h.example       # plantilla de credenciales (config.h no se sube)
│   │   └── aws_root_ca.h          # certificados raíz públicos de Amazon
│   ├── src/
│   │   └── main.cpp
│   └── platformio.ini
└── docs/img/                      # evidencias visuales
```

- **`/backend`**: una carpeta por función Lambda, cada una con su `lambda_function.py` y `requirements.txt`. Los nombres de tablas y parámetros se leen de variables de entorno; no hay nombres ni credenciales fijas en el código. Todas las respuestas incluyen encabezados CORS.
- **`/frontend`**: SPA en React 18 + Vite + Tailwind CSS. Las peticiones HTTP están separadas de la interfaz en `src/services/api.js`.
- **`/firmware`**: proyecto PlatformIO para ESP32. Las credenciales viven en `include/config.h`, que está en `.gitignore`.

---

## Tecnologías utilizadas

| Área | Tecnologías |
|---|---|
| Firmware | ESP32 (C++ / Arduino), PlatformIO, Adafruit SHT31, TinyGPSPlus, ArduinoJson, WiFiClientSecure (TLS) |
| Backend | AWS Lambda (Python 3.12, boto3), Amazon API Gateway (REST y HTTP API), Amazon DynamoDB |
| Frontend | React 18, Vite 6, Tailwind CSS 4, Leaflet + React-Leaflet, Recharts, Axios, React Router |
| Hosting | Amazon S3 + Amazon CloudFront (Origin Access Control) |

---

## Guía de instalación y ejecución

### Requisitos

- Node.js 20 o superior y npm
- Python 3.12 y AWS CLI v2 con una cuenta configurada (o AWS CloudShell)
- VS Code + extensión PlatformIO (o `pip install platformio`)

### 1. Frontend en local

```bash
cd frontend
cp .env.example .env          # pon la URL de tu HTTP API en VITE_API_GATEWAY_URL
npm install
npm run dev                   # http://localhost:5173
```

Build de producción:

```bash
npm run build                 # genera frontend/dist
```

### 2. Backend en AWS

**a) Tablas de DynamoDB**

```bash
export AWS_REGION=us-east-2

# Envíos
aws dynamodb create-table --table-name rutas \
  --attribute-definitions AttributeName=shipment_id,AttributeType=S AttributeName=device_id,AttributeType=S \
  --key-schema AttributeName=shipment_id,KeyType=HASH AttributeName=device_id,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST

# Telemetría + índice por envío y hora
aws dynamodb create-table --table-name datos-esp32 \
  --attribute-definitions AttributeName=id,AttributeType=S AttributeName=shipment_id,AttributeType=S AttributeName=timestamp,AttributeType=S \
  --key-schema AttributeName=id,KeyType=HASH \
  --global-secondary-indexes '[{"IndexName":"shipment-timestamp-index","KeySchema":[{"AttributeName":"shipment_id","KeyType":"HASH"},{"AttributeName":"timestamp","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}]' \
  --billing-mode PAY_PER_REQUEST
```

**b) Funciones Lambda**

Cada función necesita un rol de IAM con `AWSLambdaBasicExecutionRole` y permisos de DynamoDB solo sobre sus tablas (`PutItem` para la ingesta; `Query`, `Scan`, `GetItem`, `PutItem` y `UpdateItem` para las de consulta).

```bash
cd backend/lambdas/ingest_telemetry
zip -j function.zip lambda_function.py
aws lambda create-function --function-name ingest_telemetry \
  --runtime python3.12 --handler lambda_function.lambda_handler \
  --role arn:aws:iam::<ACCOUNT_ID>:role/<rol-ingest> --zip-file fileb://function.zip \
  --environment "Variables={TELEMETRY_TABLE=datos-esp32,DEVICE_API_KEY=<token-del-nodo>}"
```

Repite con `get_shipments` y `get_telemetry` usando sus variables (tabla siguiente).

**c) API Gateway**

| API | Ruta | Lambda |
|---|---|---|
| REST (nodos) | `POST /data` (integración proxy) | `ingest_telemetry` |
| HTTP API (frontend) | `GET /shipments`, `POST /shipments`, `GET /shipments/{id}`, `PATCH /shipments/{id}/status` | `get_shipments` |
| HTTP API (frontend) | `GET /shipments/{id}/latest`, `GET /shipments/{id}/telemetry` | `get_telemetry` |

En la HTTP API activa CORS con el dominio de CloudFront y `http://localhost:5173`. El contrato completo está en [`backend/docs/openapi-spec.json`](backend/docs/openapi-spec.json).

**d) Publicar el frontend**

```bash
cd frontend
echo "VITE_API_GATEWAY_URL=https://<api-id>.execute-api.us-east-2.amazonaws.com/prod" > .env.production
npm run build
aws s3 sync dist s3://<bucket-privado> --delete
aws cloudfront create-invalidation --distribution-id <DIST_ID> --paths "/*"
```

### 3. Firmware ESP32

```bash
cd firmware
cp include/config.h.example include/config.h   # llena Wi-Fi, API_URL, token e IDs
pio run                                        # compilar
pio run -t upload                              # cargar al ESP32
pio device monitor                             # ver el log serie (115200)
```

Conexiones: SHT31 en I2C (SDA = GPIO21, SCL = GPIO22, 3V3, GND); GPS NEO-6M en UART2 (TX del GPS → GPIO16, RX del GPS → GPIO17, 3V3 o 5V según el módulo, GND).

Ejemplo del JSON que envía el nodo:

```json
{
  "device_id": "AGT-ESP32-001",
  "shipment_id": "ENV-2026-101",
  "timestamp": "2026-12-02T18:00:00Z",
  "temperature_c": 6.4,
  "humidity_pct": 88.5,
  "latitude": 19.243312,
  "longitude": -104.661204,
  "speed_kmh": 62.3
}
```

---

## Variables de entorno

### `frontend/.env.example`

| Variable | Descripción |
|---|---|
| `VITE_API_GATEWAY_URL` | URL base del stage de la HTTP API, sin `/` final. Cópialo como `.env` (desarrollo) o `.env.production` (build). Ambos archivos están en `.gitignore`. |

### `firmware/include/config.h.example`

| Constante | Descripción |
|---|---|
| `WIFI_SSID`, `WIFI_PASSWORD` | Red Wi-Fi del nodo |
| `API_URL` | URL completa de `POST /data` en API Gateway |
| `DEVICE_TOKEN` | Debe coincidir con `DEVICE_API_KEY` de la Lambda; vacío si no se usa |
| `DEVICE_ID`, `SHIPMENT_ID` | Identificadores del nodo y del envío que acompaña |
| `GPS_RX_PIN`, `GPS_TX_PIN`, `SHT31_ADDR` | Pines y dirección I2C |
| `SEND_INTERVAL_MS` | Intervalo de envío (60 000 ms) |
| `GPS_MIN_SATELLITES`, `GPS_MAX_HDOP`, `GPS_MAX_AGE_MS` | Criterios para aceptar el fix del GPS |

### Variables de las Lambdas

| Lambda | Variable | Ejemplo |
|---|---|---|
| `ingest_telemetry` | `TELEMETRY_TABLE` | `datos-esp32` |
| | `DEVICE_API_KEY` (opcional) | token compartido con el nodo; si existe, se exige el encabezado `X-Device-Token` |
| `get_shipments` | `SHIPMENTS_TABLE`, `TELEMETRY_TABLE`, `TELEMETRY_INDEX` | `rutas`, `datos-esp32`, `shipment-timestamp-index` |
| `get_telemetry` | `TELEMETRY_TABLE`, `TELEMETRY_INDEX` | `datos-esp32`, `shipment-timestamp-index` |
| todas | `ALLOWED_ORIGIN` (opcional) | dominio de CloudFront; por defecto `*` |

Códigos HTTP: `201` medición o envío creado, `200` consulta correcta, `400` datos inválidos, `401` token del nodo ausente o incorrecto, `404` no encontrado, `409` envío duplicado, `500` error de DynamoDB.

---

## Evidencias visuales

**Panel general**: envíos activos, dispositivos conectados, alertas y estado de la flota.

![Panel general](docs/img/01-dashboard.png)

**Incidencia**: la última lectura del envío ENV-2026-104 (fresa) está fuera de su rango de temperatura y humedad.

![Incidencia de un envío](docs/img/02-incidencia-envio.png)

**Mapa de Leaflet**: recorrido GPS del envío, posición actual y destino.

![Mapa Leaflet](docs/img/03-mapa-leaflet.png)

**Monitoreo en tiempo real**: temperatura y humedad del sensor contra los límites de tolerancia.

![Métricas en tiempo real](docs/img/04-metricas-tiempo-real.png)

---

## Créditos y licencia

- **Alumno:** Kevin Llamas
- **Institución:** Instituto Tecnológico José Mario Molina Pasquel y Henríquez (TecMM), campus La Huerta
- **Proyecto:** Proyecto Integrador AgroTrack, 2026

Distribuido bajo la licencia [MIT](LICENSE).
