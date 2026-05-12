#include <ESP8266WiFi.h>
#include <ArduinoOTA.h>
#include <Adafruit_NeoPixel.h>

// --- Configuration WiFi ---
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

#define LED_PIN    2    // D4
#define NUM_LEDS   24

Adafruit_NeoPixel strip(NUM_LEDS, LED_PIN, NEO_GRB + NEO_KHZ800);

void setup() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) { delay(500); }

  ArduinoOTA.setHostname("D1-Emeraude-Fixe");
  ArduinoOTA.begin();

  strip.begin();
  strip.setBrightness(100); // Luminosité à 100

  // On fige la couleur une bonne fois pour toutes
  // Vert Émeraude : R=0, G=167, B=107
  for(int i=0; i<NUM_LEDS; i++) {
    strip.setPixelColor(i, strip.Color(0, 167, 107));
  }
  
  noInterrupts(); // On coupe les interruptions pour un envoi propre
  strip.show();
  interrupts();
}

void loop() {
  ArduinoOTA.handle();
  
  // Pas besoin de rafraîchir les LEDs en boucle si c'est fixe, 
  // ça évite les scintillements dus au WiFi.
}