# import time
# import random
# from threading import Thread


# def start_dispatch_simulation(session_manager, session_id):
#     """
#     Simulates responder lifecycle.
#     Runs in background thread.
#     """

#     def run():
#         incident = session_manager.get_incident(session_id)
#         if not incident:
#             return

#         units = assign_units(incident["incident_type"])

#         session_manager.update_dispatch(
#             session_id,
#             status="Units Assigned",
#             units=units,
#             eta=240
#         )

#         session_manager.add_timeline_event(
#             session_id,
#             "Units Assigned",
#             f"Assigned units: {', '.join(units)}"
#         )

#         time.sleep(5)

#         session_manager.update_dispatch(
#             session_id,
#             status="En Route",
#             units=units,
#             eta=180
#         )

#         session_manager.add_timeline_event(
#             session_id,
#             "Units En Route",
#             "Emergency units are en route to the scene."
#         )

#         time.sleep(10)

#         session_manager.update_dispatch(
#             session_id,
#             status="Arrived On Scene",
#             units=units,
#             eta=0
#         )

#         session_manager.add_timeline_event(
#             session_id,
#             "Units Arrived",
#             "Emergency responders have arrived on scene."
#         )

#     Thread(target=run).start()


# def assign_units(incident_type):

#     if incident_type == "Medical Emergency":
#         return ["Ambulance A3", "Fire Truck 12"]

#     if incident_type == "Fire Emergency":
#         return ["Fire Truck 12", "Fire Truck 8", "Ambulance A2"]

#     if incident_type == "Crime / Violence":
#         return ["Police Unit P7", "Police Unit P4", "Ambulance A1"]

#     return ["Ambulance A3"]

import re
import threading
import time
import random
from datetime import datetime

from app.services.navigation.route_service import get_route


def _build_unit_names(recommended_resources: list) -> list:
    """Convert resource descriptions like '2 Ambulances' into named units."""
    units = []
    ambulance_idx = 1
    fire_idx = 1
    police_idx = 1

    for resource in recommended_resources:
        r = resource.lower()
        match = re.search(r"(\d+)", resource)
        count = int(match.group(1)) if match else 1

        if "ambulance" in r:
            for _ in range(count):
                units.append(f"Ambulance A{ambulance_idx}")
                ambulance_idx += 1
        elif "fire truck" in r or "fire engine" in r:
            for _ in range(count):
                units.append(f"Fire Truck {fire_idx}")
                fire_idx += 1
        elif "police" in r or "law enforcement" in r:
            for _ in range(count):
                units.append(f"Police Unit P{police_idx}")
                police_idx += 1
        elif any(w in r for w in ["paramedic", "ems", "als", "bls", "cardiac", "medical"]):
            units.append(resource.strip())  # keep readable name as-is
        # skip generic/support labels like "First Aid Team" as they ride with ambulances

    return units if units else ["Ambulance A1"]


def add_timeline_event(incident, event, details):

    if "timeline" not in incident or incident["timeline"] is None:
        incident["timeline"] = []

    incident["timeline"].append({
        "timestamp": datetime.now().strftime("%H:%M:%S"),
        "event": event,
        "details": details
    })


def start_dispatch_simulation(session_manager, session_id):

    def simulate():

        incident = session_manager.get_incident(session_id)

        if not incident:
            return

        location = incident.get("location") or {"lat": 41.8781, "lng": -87.6298}

        # ------------------------------------------------
        # UNIT START LOCATIONS
        # ------------------------------------------------

        recommended = incident.get("recommended_resources") or []
        unit_names = _build_unit_names(recommended)
        offsets = [
            (+0.02, -0.02), (-0.02, +0.02), (+0.03, +0.01),
            (-0.03, -0.01), (+0.01, +0.03), (-0.01, -0.03),
        ]
        incident["unit_locations"] = [
            {"lat": location["lat"] + offsets[i % len(offsets)][0],
             "lng": location["lng"] + offsets[i % len(offsets)][1]}
            for i in range(len(unit_names))
        ]

        # ------------------------------------------------
        # GENERATE REAL ROAD ROUTES (OpenRouteService)
        # ------------------------------------------------

        incident["routes"] = []

        for unit in incident["unit_locations"]:

            try:
                route = get_route(unit, location)
                incident["routes"].append(route)

            except Exception:
                # fallback to straight line route
                incident["routes"].append([
                    unit,
                    location
                ])

        # ------------------------------------------------
        # STEP 1 — ASSIGNED
        # ------------------------------------------------

        incident["dispatch_status"] = "ASSIGNED"

        recommended = incident.get("recommended_resources") or []
        incident["assigned_units"] = _build_unit_names(recommended)

        eta_seconds = random.randint(120, 300)
        incident["eta_seconds"] = eta_seconds

        add_timeline_event(
            incident,
            "Units Assigned",
            "Emergency response units have been dispatched."
        )

        time.sleep(3)

        # ------------------------------------------------
        # STEP 2 — EN ROUTE
        # ------------------------------------------------

        incident["dispatch_status"] = "EN_ROUTE"

        add_timeline_event(
            incident,
            "Units En Route",
            "Response units are traveling to the incident location."
        )

        # ------------------------------------------------
        # STEP 3 — ETA COUNTDOWN
        # ------------------------------------------------

        while incident.get("eta_seconds") and incident["eta_seconds"] > 0:

            time.sleep(1)

            incident["eta_seconds"] -= 1

            if incident["eta_seconds"] <= 60 and incident["dispatch_status"] != "NEAR_SCENE":

                incident["dispatch_status"] = "NEAR_SCENE"

                add_timeline_event(
                    incident,
                    "Units Near Scene",
                    "Response units are approaching the incident location."
                )

        # ------------------------------------------------
        # STEP 4 — ARRIVED
        # ------------------------------------------------

        incident["dispatch_status"] = "ARRIVED"
        incident["eta_seconds"] = None

        add_timeline_event(
            incident,
            "Units Arrived",
            "Emergency responders have arrived at the scene."
        )

    thread = threading.Thread(target=simulate)
    thread.daemon = True
    thread.start()