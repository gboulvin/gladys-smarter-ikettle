# Smarter iKettle

Control your Smarter iKettle kettles from Gladys, directly over your local network: no cloud, no account.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Smarter iKettle** and click **Install**.
3. Wait for the container to start.

## Configuration

Give each kettle a **fixed IP address** (DHCP reservation on your router): the address identifies the device in Gladys, a new address creates a new device.

In the **Configuration** tab:

- **Kettle addresses**: the IP addresses, separated by commas (`ip:port` if the port is not 2081).
- **Target temperature**: reached when you turn the kettle on from Gladys (20 to 100 °C).
- **Keep warm**: minutes of keep-warm after heating (0 to 30, 0 = off).

The **Test the connection** button checks that every kettle answers. Then open the **Discovery** tab and add the kettles.

## Usage

Each kettle has a **Heating** switch (on starts a cycle to the target temperature, off stops it) and a **Water temperature** sensor. The kettle is read once a minute.

The kettle protocol is the one documented by the community, not by Smarter: if your kettle does not answer, check the logs and open an issue.

## Scenes and dashboards

- Triggers: **Water ready** (a heating cycle ended, with the water temperature) and **Kettle unreachable**.
- Actions: **Heat the water** (temperature and keep-warm time) and **Stop the kettle**.
- Widget **Kettles**: water temperature, status, and Boil / Stop buttons.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-smarter-ikettle/issues).
