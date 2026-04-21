import requests

ORS_API_KEY = "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjAxNDM4NTMyNDBlYzQxN2NiZWEzYTlhYWI1ZmJkNzFjIiwiaCI6Im11cm11cjY0In0="


def get_route(start, end):

    url = "https://api.openrouteservice.org/v2/directions/driving-car"

    headers = {
        "Authorization": ORS_API_KEY,
        "Content-Type": "application/json"
    }

    body = {
        "coordinates": [
            [start["lng"], start["lat"]],
            [end["lng"], end["lat"]]
        ]
    }

    response = requests.post(url, json=body, headers=headers)

    data = response.json()

    coordinates = data["routes"][0]["geometry"]["coordinates"]

    # convert to lat/lng format
    return [{"lat": c[1], "lng": c[0]} for c in coordinates]