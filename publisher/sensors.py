"""Simuladores de sensores industriais com variação realista.

Cada sensor mantém um estado interno (random walk com limites) e expõe step(),
que avança o estado em 1 tick e retorna a leitura medida (com ruído gaussiano).
"""
import random
from dataclasses import dataclass


@dataclass
class Sensor:
    name: str          # "temperatura"
    unit: str          # "°C"
    min_value: float
    max_value: float
    value: float       # estado atual real (sem ruído)
    drift: float       # amplitude máxima de variação por tick
    noise: float       # desvio-padrão do ruído de medição

    def step(self) -> float:
        """Avança 1 tick e retorna a leitura medida (com ruído)."""
        self.value += random.uniform(-self.drift, self.drift)
        self.value = max(self.min_value, min(self.max_value, self.value))
        measured = self.value + random.gauss(0, self.noise)
        # Não deixa a leitura sair da faixa nominal
        measured = max(self.min_value, min(self.max_value, measured))
        return round(measured, 2)


def build_sensors() -> list[Sensor]:
    """Cria os 4 sensores do tanque com valores iniciais e dinâmica realista."""
    return [
        Sensor("temperatura", "°C",    20.0,  90.0, value=65.0,  drift=0.8, noise=0.3),
        Sensor("nivel",       "%",      0.0, 100.0, value=70.0,  drift=0.5, noise=0.2),
        Sensor("pressao",     "bar",    0.0,  10.0, value=4.5,   drift=0.2, noise=0.05),
        Sensor("vazao",       "L/min",  0.0, 200.0, value=120.0, drift=5.0, noise=1.0),
    ]
