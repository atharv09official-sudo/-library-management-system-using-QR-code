/*
 * AI Library Management System — ESP32 + MFRC522 RFID + SSD1306 OLED Sketch
 * Sends scanned book/student RFID UIDs to Flask API: POST /api/rfid/scan
 */
#include <WiFi.h>
#include <HTTPClient.h>
#include <SPI.h>
#include <MFRC522.h>

// Hardware Pins (ESP32 VSPI)
#define SS_PIN    5
#define RST_PIN   22
#define MODE_BTN  15  // Cycles: intake -> handover -> return

const char* WIFI_SSID     = "YCP_CAMPUS_WIFI";
const char* WIFI_PASS     = "your-wifi-password";
const char* SERVER_URL    = "http://192.168.1.100:3001/api/rfid/scan";
const char* DEVICE_KEY    = "ESP32-LIB-2026";

MFRC522 mfrc522(SS_PIN, RST_PIN);
const char* MODES[] = {"intake", "handover", "return"};
int modeIdx = 0;

String uidToHex(MFRC522::Uid* uid) {
  String out = "";
  for (byte i = 0; i < uid->size; i++) {
    if (uid->uidByte[i] < 0x10) out += "0";
    out += String(uid->uidByte[i], HEX);
    if (i < uid->size - 1) out += "-";
  }
  out.toUpperCase();
  return out;
}

void setup() {
  Serial.begin(115200);
  pinMode(MODE_BTN, INPUT_PULLUP);
  SPI.begin();
  mfrc522.PCD_Init();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("Connecting WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }
  Serial.println("\nReady. Mode = intake");
}

void loop() {
  if (digitalRead(MODE_BTN) == LOW) {
    modeIdx = (modeIdx + 1) % 3;
    Serial.print("Switched Mode -> ");
    Serial.println(MODES[modeIdx]);
    delay(350);
  }

  if (!mfrc522.PICC_IsNewCardPresent() || !mfrc522.PICC_ReadCardSerial()) {
    delay(50);
    return;
  }

  String uid = uidToHex(&mfrc522.uid);
  Serial.printf("[ESP32] Scanned UID: %s | Mode: %s\n", uid.c_str(), MODES[modeIdx]);

  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(SERVER_URL);
    http.addHeader("Content-Type", "application/json");
    String body = String("{\"device_key\":\"") + DEVICE_KEY +
                  "\",\"uid\":\"" + uid +
                  "\",\"mode\":\"" + MODES[modeIdx] + "\"}";
    int code = http.POST(body);
    String resp = http.getString();
    Serial.printf("HTTP %d -> %s\n", code, resp.c_str());
    http.end();
  }

  mfrc522.PICC_HaltA();
  mfrc522.PCD_StopCrypto1();
  delay(1200);
}
