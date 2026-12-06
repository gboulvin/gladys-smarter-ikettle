# Smarter iKettle

Controle sus hervidores Smarter iKettle desde Gladys, directamente en su red local: sin nube, sin cuenta.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Smarter iKettle** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque.

## Configuración

Dé a cada hervidor una **dirección IP fija** (reserva DHCP en el router): la dirección identifica el dispositivo en Gladys, una dirección nueva crea un dispositivo nuevo.

En la pestaña **Configuración**:

- **Direcciones de los hervidores**: las IP separadas por comas (`ip:puerto` si el puerto no es 2081).
- **Temperatura objetivo**: se alcanza al encender el hervidor desde Gladys (20 a 100 °C).
- **Mantener caliente**: minutos tras calentar (0 a 30, 0 = desactivado).

El botón **Probar la conexión** comprueba que cada hervidor responde. Abra después la pestaña **Descubrimiento** y añada los hervidores.

## Uso

Cada hervidor tiene un interruptor **Calentamiento** (encender inicia un ciclo hasta la temperatura objetivo, apagar lo detiene) y un sensor **Temperatura del agua**. El hervidor se lee una vez por minuto.

El protocolo es el documentado por la comunidad, no por Smarter: si su hervidor no responde, revise los registros y abra una incidencia.

## Escenas y paneles

- Disparadores: **Agua lista** (un ciclo de calentamiento terminó, con la temperatura del agua) e **Hervidor inaccesible**.
- Acciones: **Calentar el agua** (temperatura y tiempo de mantenimiento) y **Detener el hervidor**.
- Widget **Hervidores**: temperatura del agua, estado y botones Hervir / Detener.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-smarter-ikettle/issues).
