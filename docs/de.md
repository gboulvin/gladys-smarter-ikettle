# Smarter iKettle

Steuern Sie Ihre Smarter iKettle Wasserkocher direkt im lokalen Netzwerk aus Gladys: ohne Cloud, ohne Konto.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Smarter iKettle** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Geben Sie jedem Wasserkocher eine **feste IP-Adresse** (DHCP-Reservierung im Router): Die Adresse identifiziert das Gerät in Gladys, eine neue Adresse erzeugt ein neues Gerät.

Im Reiter **Konfiguration**:

- **Adressen der Wasserkocher**: IP-Adressen, durch Kommas getrennt (`ip:port`, wenn der Port nicht 2081 ist).
- **Zieltemperatur**: wird beim Einschalten über Gladys erreicht (20 bis 100 °C).
- **Warmhalten**: Minuten nach dem Erhitzen (0 bis 30, 0 = aus).

Die Schaltfläche **Verbindung testen** prüft, ob jeder Wasserkocher antwortet. Öffnen Sie dann den Reiter **Erkennung** und fügen Sie die Wasserkocher hinzu.

## Verwendung

Jeder Wasserkocher hat einen Schalter **Heizen** (Ein startet einen Zyklus bis zur Zieltemperatur, Aus stoppt ihn) und einen Sensor **Wassertemperatur**. Der Wasserkocher wird einmal pro Minute abgefragt.

Das Protokoll stammt aus der Community-Dokumentation, nicht von Smarter: Antwortet Ihr Wasserkocher nicht, prüfen Sie die Protokolle und eröffnen Sie ein Issue.

## Szenen und Dashboards

- Auslöser: **Wasser fertig** (ein Heizzyklus ist beendet, mit Wassertemperatur) und **Wasserkocher nicht erreichbar**.
- Aktionen: **Wasser erhitzen** (Temperatur und Warmhaltezeit) und **Wasserkocher stoppen**.
- Widget **Wasserkocher**: Wassertemperatur, Status und Tasten Aufkochen / Stopp.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-smarter-ikettle/issues).
