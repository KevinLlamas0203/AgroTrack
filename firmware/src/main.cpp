// =============================================================================
//  AgroTrack - Nodo IoT de monitoreo de envios agricolas
//
//  Hardware: ESP32 DevKit v1 + SHT31 (I2C) + GPS NEO-6M (UART2)
//  Cada SEND_INTERVAL_MS (60 s) lee temperatura, humedad y posicion, arma un
//  JSON y lo envia por HTTPS POST a API Gateway -> Lambda ingest_telemetry.
//
//  - Reconexion automatica a Wi-Fi sin bloquear la lectura del GPS.
//  - Solo se envian coordenadas si el fix del GPS es valido (satelites, HDOP
//    y antiguedad); sin fix valido la medicion no se transmite.
//  - La hora de la medicion es UTC (GPS o, si no hay fecha GPS, NTP).
// =============================================================================
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <Adafruit_SHT31.h>
#include <TinyGPSPlus.h>
#include <ArduinoJson.h>
#include <time.h>

#if __has_include("config.h")
#include "config.h"
#else
#error "Falta include/config.h. Copia include/config.h.example como include/config.h y llena tus datos."
#endif
#include "aws_root_ca.h"

// ---------------------------------------------------------------------------
Adafruit_SHT31 sht31;
TinyGPSPlus gps;
HardwareSerial gpsSerial(2);

bool shtListo = false;
unsigned long ultimoEnvio = 0;
unsigned long ultimoIntentoWifi = 0;

struct Medicion {
  float temperatura;
  float humedad;
  double latitud;
  double longitud;
  double velocidad;
  char timestamp[25];
};

// ---------------------------------------------------------------------------
//  Wi-Fi
// ---------------------------------------------------------------------------
void iniciarWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  ultimoIntentoWifi = millis();
  Serial.printf("[WiFi] Conectando a %s...\n", WIFI_SSID);
}

// Se llama en cada vuelta del loop: si se perdio la red, reintenta cada
// WIFI_RETRY_MS sin detener la lectura del GPS.
void mantenerWifi() {
  static bool estabaConectado = false;
  bool conectado = WiFi.status() == WL_CONNECTED;

  if (conectado && !estabaConectado) {
    Serial.printf("[WiFi] Conectado. IP: %s  RSSI: %d dBm\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
    configTime(0, 0, "pool.ntp.org", "time.nist.gov");  // hora UTC de respaldo
  }
  if (!conectado && estabaConectado) {
    Serial.println("[WiFi] Conexion perdida. Reintentando...");
  }
  if (!conectado && millis() - ultimoIntentoWifi >= WIFI_RETRY_MS) {
    ultimoIntentoWifi = millis();
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    Serial.println("[WiFi] Nuevo intento de conexion");
  }
  estabaConectado = conectado;
}

// ---------------------------------------------------------------------------
//  GPS
// ---------------------------------------------------------------------------
void leerGps() {
  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }
}

bool fixGpsValido() {
  if (!gps.location.isValid() || gps.location.age() > GPS_MAX_AGE_MS) return false;
  if (!gps.satellites.isValid() || gps.satellites.value() < GPS_MIN_SATELLITES) return false;
  if (!gps.hdop.isValid() || gps.hdop.hdop() > GPS_MAX_HDOP) return false;
  return true;
}

// Hora UTC en formato ISO 8601 (2026-12-02T18:00:00Z).
bool obtenerTimestamp(char *destino, size_t largo) {
  if (gps.date.isValid() && gps.time.isValid() && gps.date.year() >= 2024 &&
      gps.time.age() < GPS_MAX_AGE_MS) {
    snprintf(destino, largo, "%04d-%02d-%02dT%02d:%02d:%02dZ", gps.date.year(),
             gps.date.month(), gps.date.day(), gps.time.hour(), gps.time.minute(),
             gps.time.second());
    return true;
  }
  struct tm t;
  if (getLocalTime(&t, 100)) {
    strftime(destino, largo, "%Y-%m-%dT%H:%M:%SZ", &t);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
//  Medicion y envio
// ---------------------------------------------------------------------------
bool tomarMedicion(Medicion &m) {
  if (!shtListo) {
    Serial.println("[SHT31] Sensor no disponible");
    return false;
  }
  m.temperatura = sht31.readTemperature();
  m.humedad = sht31.readHumidity();
  if (isnan(m.temperatura) || isnan(m.humedad)) {
    Serial.println("[SHT31] Lectura invalida");
    return false;
  }
  if (!fixGpsValido()) {
    Serial.printf("[GPS] Sin fix valido (sat: %u, hdop: %.1f). No se envian coordenadas.\n",
                  gps.satellites.value(), gps.hdop.hdop());
    return false;
  }
  m.latitud = gps.location.lat();
  m.longitud = gps.location.lng();
  m.velocidad = gps.speed.isValid() ? gps.speed.kmph() : 0.0;
  if (!obtenerTimestamp(m.timestamp, sizeof(m.timestamp))) {
    Serial.println("[Hora] Sin hora UTC disponible");
    return false;
  }
  return true;
}

// Redondea a un numero fijo de decimales para un JSON compacto.
double redondear(double valor, int decimales) {
  double f = pow(10.0, decimales);
  return round(valor * f) / f;
}

bool enviarMedicion(const Medicion &m) {
  JsonDocument doc;
  doc["device_id"] = DEVICE_ID;
  doc["shipment_id"] = SHIPMENT_ID;
  doc["timestamp"] = m.timestamp;
  doc["temperature_c"] = redondear(m.temperatura, 2);
  doc["humidity_pct"] = redondear(m.humedad, 2);
  doc["latitude"] = redondear(m.latitud, 6);
  doc["longitude"] = redondear(m.longitud, 6);
  doc["speed_kmh"] = redondear(m.velocidad, 1);

  String cuerpo;
  serializeJson(doc, cuerpo);

  WiFiClientSecure cliente;
  cliente.setCACert(AWS_ROOT_CA);

  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  if (!http.begin(cliente, API_URL)) {
    Serial.println("[HTTP] No se pudo iniciar la conexion");
    return false;
  }
  http.addHeader("Content-Type", "application/json");
  if (strlen(DEVICE_TOKEN) > 0) {
    http.addHeader("X-Device-Token", DEVICE_TOKEN);
  }

  int codigo = http.POST(cuerpo);
  String respuesta = http.getString();
  http.end();

  Serial.printf("[HTTP] POST %s -> %d %s\n", cuerpo.c_str(), codigo, respuesta.c_str());
  return codigo == 201;
}

// ---------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\n== AgroTrack | Nodo " DEVICE_ID " ==");

  Wire.begin();
  shtListo = sht31.begin(SHT31_ADDR);
  Serial.println(shtListo ? "[SHT31] Listo" : "[SHT31] No encontrado, revisa el cableado I2C");

  gpsSerial.begin(GPS_BAUD, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  iniciarWifi();
}

void loop() {
  leerGps();
  mantenerWifi();

  if (millis() - ultimoEnvio < SEND_INTERVAL_MS) return;
  ultimoEnvio = millis();

  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[Envio] Sin Wi-Fi, se omite esta medicion");
    return;
  }

  Medicion m;
  if (!tomarMedicion(m)) return;

  // Un reintento si falla (la Lambda no duplica: id = device_id#timestamp).
  if (!enviarMedicion(m)) {
    delay(2000);
    enviarMedicion(m);
  }
}
