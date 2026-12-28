#!/usr/bin/env python3
"""Generate deterministic golden fixtures from the Python reference implementation.

Run from anywhere:
    .venv/bin/python MIGRATION/scripts/dump_fixtures.py

The Python `src/` tree is the source of truth until the TypeScript port reaches
parity. Fixtures are written to MIGRATION/fixtures/ and consumed by Vitest.
"""

from __future__ import annotations

import copy
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT))

FIXTURES_DIR = ROOT / "MIGRATION" / "fixtures"

from core.config.color import Color
from core.config.config import Config
from core.models.geometry.direction import Direction
from core.models.geometry.edge import Edge
from core.models.geometry.node import Node
from core.models.geometry.pose import Pose
from core.models.geometry.position import Position
from core.models.rail import Rail
from core.models.railway.railway_system import RailwaySystem
from core.models.schedule import Schedule
from core.models.time import Time
from core.models.timetable import Timetable
from core.models.train import Train
from core.models.train_config import TrainConfig
from shared.ui.enums.edge_action import EdgeAction
from shared.ui.services.color_from_speed import color_from_speed
from modules.simulation.models.simulation_state import TimeControlMode
from modules.simulation.ui.simulation_target import find_simulation_target
from modules.setup.construction.ui.tools.signal.signal_target import find_signal_target
from modules.setup.construction.ui.tools.track.track_target import find_track_target
from core.graphics.camera import Camera


# ---------------------------------------------------------------------------
# Serialization helpers
# ---------------------------------------------------------------------------

def node_dict(node: Node) -> dict:
    return node.to_dict()


def pos_dict(pos: Position) -> dict:
    return {"x": pos.x, "y": pos.y}


def node_tuple(node: Node) -> tuple[int, int, int]:
    return (node.x, node.y, node.level)


def edge_dict(edge: Edge) -> dict:
    return {"a": node_dict(edge.a), "b": node_dict(edge.b)}


def edge_tuple(edge: Edge) -> tuple[tuple[int, int, int], tuple[int, int, int]]:
    a, b = node_tuple(edge.a), node_tuple(edge.b)
    return (a, b) if a <= b else (b, a)


def sorted_edge_dicts(edges) -> list[dict]:
    return [edge_dict(Edge(Node(*a), Node(*b))) for a, b in sorted(edge_tuple(e) for e in edges)]


def pose_dict(pose: Pose) -> dict:
    direction = pose.direction
    if hasattr(direction, "to_dict"):
        direction_dict = direction.to_dict()
    elif isinstance(direction, dict):
        direction_dict = direction
    else:
        direction_dict = {"x": direction[0], "y": direction[1]}
    return {"node": node_dict(pose.node), "direction": direction_dict}


def pose_tuple(pose: Pose) -> tuple[int, int, int, int, int]:
    return (pose.node.x, pose.node.y, pose.node.level, pose.direction.x, pose.direction.y)


def target_pose(pose: Pose) -> dict:
    return pose_dict(pose)


def path_nodes_to_dicts(path) -> list[dict] | None:
    if path is None:
        return None
    return [node_dict(n) for n in path]


def sorted_node_dicts(nodes) -> list[dict]:
    return [node_dict(n) for n in sorted(nodes, key=node_tuple)]


def normalize_edge_endpoints(edge: dict) -> dict:
    a = edge["a"]
    b = edge["b"]
    ta = (a["x"], a["y"], a.get("level", 0))
    tb = (b["x"], b["y"], b.get("level", 0))
    if ta > tb:
        edge = {**edge, "a": b, "b": a}
    return edge


def normalize_platform(platform: list[dict]) -> list[dict]:
    normalized = [normalize_edge_endpoints(copy.deepcopy(e)) for e in platform]
    normalized.sort(
        key=lambda e: (
            (e["a"]["x"], e["a"]["y"], e["a"].get("level", 0)),
            (e["b"]["x"], e["b"]["y"], e["b"].get("level", 0)),
        )
    )
    return normalized


def normalize_saved(data: dict) -> dict:
    """Canonicalize unordered collections in a saved map document.

    Semantics preserved; only ordering of graph nodes/edges, station platforms
    and signal list is normalized so Python and TypeScript can compare values
    with plain deep equality.
    """
    out = copy.deepcopy(data)

    graph = out["graph"]
    graph["nodes"].sort(
        key=lambda n: (n["id"]["x"], n["id"]["y"], n["id"].get("level", 0))
    )
    for edge in graph["edges"]:
        s = edge["source"]
        t = edge["target"]
        ts = (s["x"], s["y"], s.get("level", 0))
        tt = (t["x"], t["y"], t.get("level", 0))
        if ts > tt:
            edge["source"], edge["target"] = t, s
    graph["edges"].sort(
        key=lambda e: (
            (e["source"]["x"], e["source"]["y"], e["source"].get("level", 0)),
            (e["target"]["x"], e["target"]["y"], e["target"].get("level", 0)),
        )
    )

    stations = out["station_repository"]["stations"]
    stations.sort(key=lambda s: s["id"])
    for station in stations:
        station["platforms"] = sorted(
            (normalize_platform(platform) for platform in station["platforms"]),
            key=lambda platform: json.dumps(platform, sort_keys=True),
        )

    signals = out["signal_repository"]
    # SignalRepository.to_dict stores Pose.to_dict() entries directly.
    signals.sort(
        key=lambda s: (
            s["node"]["x"],
            s["node"]["y"],
            s["node"].get("level", 0),
            s["direction"]["x"],
            s["direction"]["y"],
        )
    )

    out["train_repository"]["trains"].sort(key=lambda t: t["id"])
    return out


def stable_stringify(value) -> str:
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def sha256_json(value) -> str:
    return hashlib.sha256(stable_stringify(value).encode("utf-8")).hexdigest()


def write_fixture(name: str, data) -> None:
    FIXTURES_DIR.mkdir(parents=True, exist_ok=True)
    path = FIXTURES_DIR / name
    path.write_text(
        json.dumps(data, indent=2, ensure_ascii=False, sort_keys=True) + "\n",
        encoding="utf-8",
    )


def attempt(fn):
    try:
        return {"ok": True, "value": fn()}
    except Exception as exc:  # fixtures record intentional error cases too
        return {
            "ok": False,
            "error_type": type(exc).__name__,
            "error": str(exc),
        }


# ---------------------------------------------------------------------------
# Scenario builders
# ---------------------------------------------------------------------------

def make_line(count: int = 6, speed: int = 100, length: int = Config.SHORT_SECTION_LENGTH):
    railway = RailwaySystem()
    nodes = [Node(i, 0) for i in range(count)]
    railway.graph_service.add_section(nodes, speed=speed, length=length)
    return railway, nodes


def build_operations() -> dict:
    result: dict = {}

    # -- geometry service / pathfinder / signalling on a clean straight line --
    line, nodes = make_line(6)
    pathfinder = line.pathfinder
    result["pathfinder"] = {
        "grid_path_pose_1_0": path_nodes_to_dicts(
            pathfinder.find_grid_path(Pose(Node(0, 0), Direction(1, 0)), Node(4, 0))
        ),
        "grid_path_pose_zero": path_nodes_to_dicts(
            pathfinder.find_grid_path(Pose(Node(0, 0), Direction(0, 0)), Node(3, 1))
        ),
        "tunnel_path_under_existing_track": path_nodes_to_dicts(
            pathfinder.find_tunnel_path(
                Pose(Node(0, 0), Direction(1, 0)),
                Pose(Node(4, 0), Direction(1, 0)),
            )
        ),
    }

    tunnel_railway, _ = make_line(2)
    tunnel_railway.graph_service.add_section([Node(5, 0), Node(6, 0)], 100, 50)
    result["pathfinder"]["tunnel_path_between_stubs"] = path_nodes_to_dicts(
        tunnel_railway.pathfinder.find_tunnel_path(
            Pose(Node(0, 0), Direction(-1, 0)),
            Pose(Node(5, 0), Direction(1, 0)),
        )
    )

    # Blocked node (station area) raises ValueError
    blocked_line, blocked_nodes = make_line(6)
    blocked_line.stations.add(Node(2, 0), "Blocked")
    result["pathfinder_blocked"] = {
        "is_node_blocked_2": blocked_line.pathfinder.is_node_blocked(Node(2, 0)),
        "is_node_blocked_5": blocked_line.pathfinder.is_node_blocked(Node(5, 0)),
        "find_grid_path_blocked": attempt(
            lambda: path_nodes_to_dicts(
                blocked_line.pathfinder.find_grid_path(
                    Pose(Node(0, 0), Direction(1, 0)), Node(5, 0)
                )
            )
        ),
    }

    # -- graph service scenario: line + branch + curve --
    graph_line, _ = make_line(6)
    graph_line.graph_service.add_section([Node(2, 0), Node(2, 1)], speed=100, length=50)
    graph_line.graph_service.add_section(
        [Node(5, 0), Node(5, 1), Node(6, 1)], speed=80, length=500
    )
    all_nodes = sorted(graph_line.graph.nodes, key=node_tuple)
    result["graph_service"] = {
        "node_count": len(all_nodes),
        "edge_count": len(graph_line.graph.edges),
        "junctions": sorted_node_dicts(graph_line.graph_service.junctions),
        "is_curve": {
            f"{n.x},{n.y},{n.level}": graph_line.graph_service.is_curve(n)
            for n in all_nodes
        },
        "graph_middle": pos_dict(graph_line.graph_service.get_graph_middle()),
        "is_tunnel_entry_2_0": graph_line.graph_service.is_tunnel_entry(Node(2, 0)),
        "is_tunnel_entry_5_0": graph_line.graph_service.is_tunnel_entry(Node(5, 0)),
        "closest_edge_at_1_2": attempt(
            lambda: edge_dict(graph_line.graph_service.get_closest_edge(Position(1.2, 0.1)))
        ),
        "closest_edge_at_10_10": attempt(
            lambda: (
                e.to_dict()
                if (e := graph_line.graph_service.get_closest_edge(Position(10, 10)))
                else None
            )
        ),
    }

    # get_section / previews on plain line
    plain, plain_nodes = make_line(9)
    center_edge = Edge(Node(3, 0), Node(4, 0))
    section_nodes, section_edges = plain.graph_service.get_section(center_edge)
    platform_ok, platform_edges = plain.graph_service.calculate_platform_preview(
        center_edge, 3
    )
    train_ok, train_edges = plain.graph_service.calculate_train_preview(
        center_edge, TrainConfig(car_count=2).total_length
    )
    result["graph_service"].update(
        {
            "section_nodes": sorted_node_dicts(section_nodes),
            "section_edges": sorted_edge_dicts(section_edges),
            "platform_preview_3": {
                "ok": platform_ok,
                "edges": sorted_edge_dicts(platform_edges),
            },
            "train_preview_len2": {
                "ok": train_ok,
                "edges": sorted_edge_dicts(train_edges),
            },
        }
    )

    # -- signalling scenario --
    sig_railway, sig_nodes = make_line(9)
    signal_a_pose = Pose(Node(1, 0), Direction(1, 0))
    signal_b_pose = Pose(Node(5, 0), Direction(1, 0))
    sig_railway.signals.set(signal_a_pose)
    sig_railway.signals.set(signal_b_pose)
    signal_a = sig_railway.signals.get(Node(1, 0))
    signal_b = sig_railway.signals.get(Node(5, 0))

    path = sig_railway.signalling.find_path(signal_a.pose, signal_b.pose)
    preview = sig_railway.signalling.get_path_preview(signal_a, signal_b)
    connected = sig_railway.signalling.connect_signals(signal_a, signal_b)
    connected_next_signal_pose = (
        pose_dict(signal_a.next_signal.pose) if signal_a.next_signal else None
    )
    connected_path = sorted_edge_dicts(signal_a.path)
    locked_after_connect = {
        f"{a.x},{a.y}->{b.x},{b.y}": sig_railway.signalling.is_edge_locked(Edge(a, b))
        for a, b in [(Node(i, 0), Node(i + 1, 0)) for i in range(8)]
    }
    sig_railway.signalling.drop_signal(signal_a)
    locked_after_drop = {
        f"{a.x},{a.y}->{b.x},{b.y}": sig_railway.signalling.is_edge_locked(Edge(a, b))
        for a, b in [(Node(i, 0), Node(i + 1, 0)) for i in range(8)]
    }

    auto_railway, _ = make_line(9)
    auto_railway.signals.set(signal_a_pose)
    auto_railway.signals.set(signal_b_pose)
    auto_a = auto_railway.signals.get(Node(1, 0))
    auto_b = auto_railway.signals.get(Node(5, 0))
    auto_message = auto_railway.signalling.auto_connect_signals(auto_a, auto_b)

    init_railway, _ = make_line(9)
    init_railway.signals.set(signal_a_pose)
    init_signal = init_railway.signals.get(Node(1, 0))
    init_path_edges, init_signal_result = init_railway.signalling.set_initial_path(
        Pose(Node(0, 0), Direction(1, 0))
    )
    result["signalling"] = {
        "find_path": [pose_dict(p) for p in path] if path is not None else None,
        "path_preview": sorted_edge_dicts(preview),
        "connect_success": connected,
        "connected_next_signal_pose": connected_next_signal_pose,
        "connected_path": connected_path,
        "locked_after_connect": locked_after_connect,
        "locked_after_drop": locked_after_drop,
        "auto_connect_message": auto_message,
        "auto_connect_next_signal_pose": (
            pose_dict(auto_a.next_signal.pose) if auto_a.next_signal else None
        ),
        "auto_signals_count": len(auto_railway.signalling.auto_signals),
        "set_initial_path_edges": sorted_edge_dicts(init_path_edges),
        "set_initial_path_signal_pose": (
            pose_dict(init_signal_result.pose) if init_signal_result else None
        ),
        "find_path_same_node": path_nodes_to_dicts(
            sig_railway.signalling.find_path(signal_a.pose, signal_a.pose)
        ),
    }

    # -- timetables and schedules --
    line_for_tt, nodes_for_tt = make_line(9)
    station_a = line_for_tt.stations.add(Node(1, 0), "Alpha")
    station_b = line_for_tt.stations.add(Node(4, 0), "Beta")
    station_c = line_for_tt.stations.add(Node(7, 0), "Gamma")
    timetable = Timetable(
        code="T1",
        color="GREEN",
        first_train=420,
        last_train=540,
        frequency=60,
        stops=[
            {"station": station_a, "travel_time": None, "stop_time": None},
            {"station": station_b, "travel_time": 5, "stop_time": 2},
            {"station": station_c, "travel_time": 4, "stop_time": None},
        ],
    )
    line_for_tt.timetables.add(timetable)
    timetable.calculate_start_times()
    start_times_before = list(timetable.start_times)
    schedule = timetable.create_schedule(420)
    schedule_snapshot = {
        "timetable_code": schedule.timetable_code,
        "color": schedule.color,
        "stops": copy.deepcopy(schedule.stops),
        "index": schedule.index,
        "arrival_time_initial": schedule.get_arrival_time(),
        "departure_time_initial": schedule.get_departure_time(),
        "next_station": schedule.get_next_station().name,
        "remaining_stops": schedule.get_remaining_stops(),
    }
    schedule.depart_station()
    schedule_after_depart = {
        "index": schedule.index,
        "arrival_time": schedule.get_arrival_time(),
        "departure_time": schedule.get_departure_time(),
        "next_station": schedule.get_next_station().name,
        "remaining_stops": schedule.get_remaining_stops(),
    }
    result["timetable"] = {
        "start_times_before": start_times_before,
        "start_times_after_create": list(timetable.start_times),
        "to_dict": timetable.to_dict(),
        "get_full_travel_time": timetable.get_full_travel_time(),
        "schedule_initial": {
            k: v
            for k, v in schedule_snapshot.items()
            if k not in ("stops", "next_station", "remaining_stops")
        }
        | {
            "stops": [
                {
                    "station": s["station"].name,
                    "arrival_time": s["arrival_time"],
                    "departure_time": s["departure_time"],
                }
                for s in schedule_snapshot["stops"]
            ],
            "next_station": schedule_snapshot["next_station"],
            "remaining_stops": schedule_snapshot["remaining_stops"],
        },
        "schedule_after_depart": schedule_after_depart,
    }

    # -- Time model --
    time = Time()
    time_results = {
        "initial_hms": list(time.get_hms()),
        "set_invalid": attempt(lambda: time.set_time_from_string("bad")),
        "set_04_49": attempt(lambda: time.set_time_from_string("04:49")),
        "in_minutes_after_set": time.in_minutes(),
        "hms_after_set": list(time.get_hms()),
    }
    time.current_time = 0
    time.add(86399.5)
    time_results["after_add_86399_5"] = {
        "current_time": time.current_time,
        "hms": list(time.get_hms()),
    }
    time.current_time = 3661.9
    time_results["hms_3661_9"] = list(time.get_hms())
    result["time"] = time_results

    # -- Train movement scenario --
    train_line, train_nodes = make_line(10, speed=100)
    edges = [Edge(train_nodes[i], train_nodes[i + 1]) for i in range(9)]
    train_config = TrainConfig(car_count=2)
    train = Train(edges[:8], train_line, train_config)
    train_id = train_line.trains.add_to_repository(train)
    train.start()

    def train_snapshot() -> dict:
        return {
            "id": train.id,
            "live": train.live,
            "speed": train.speed,
            "path_distance": train._path_distance,
            "path": [edge_dict(rail.edge) for rail in train.path],
            "occupied_rails": [edge_dict(r.edge) for r in train.get_occupied_rails()],
            "distance_until_next_edge": train.get_distance_until_next_edge(),
            "routed_to_station": train._routed_to_station_ahead,
            "stop_time_counter": train._stop_time_counter,
            "is_late": train.is_late(),
        }

    initial_snapshot = train_snapshot()
    snapshots = []
    for tick_index in range(1, 41):
        train.tick()
        if tick_index in (1, 2, 5, 10, 20, 40):
            snapshots.append({"tick": tick_index, **train_snapshot()})
    result["train_simulation"] = {
        "config": {
            "car_count": train_config.car_count,
            "total_length": train_config.total_length,
            "copy_acceleration": train_config.copy().acceleration,
            "copy_deceleration": train_config.copy().deceleration,
            "to_dict": train_config.to_dict(),
        },
        "train_id": train_id,
        "initial": initial_snapshot,
        "snapshots": snapshots,
    }

    # -- Synthetic save/load roundtrip with all repositories --
    save_line, save_nodes = make_line(6, speed=90)
    save_station = save_line.stations.add(Node(2, 0), "Central")
    platform_edges = frozenset(
        [Edge(Node(1, 0), Node(2, 0)), Edge(Node(2, 0), Node(3, 0))]
    )
    save_line.stations.add_platform(save_station.id, platform_edges)
    save_line.signals.set(Pose(Node(1, 0), Direction(1, 0)))
    save_line.signals.set(Pose(Node(4, 0), Direction(1, 0)))
    save_tt = Timetable(
        code="S1",
        color="BLUE",
        first_train=480,
        last_train=600,
        frequency=30,
        stops=[
            {"station": save_station, "travel_time": None, "stop_time": None},
            {"station": save_line.stations.add(Node(5, 0), "East"), "travel_time": 3, "stop_time": None},
        ],
    )
    save_line.timetables.add(save_tt)
    save_train = Train(
        [Edge(Node(3, 0), Node(4, 0)), Edge(Node(4, 0), Node(5, 0))],
        save_line,
        TrainConfig(car_count=1),
    )
    save_line.trains.add_to_repository(save_train)
    raw_saved = save_line.to_dict()
    normalized_saved = normalize_saved(raw_saved)
    loading = RailwaySystem()
    loading.replace_from_dict(raw_saved)
    reloaded_normalized = normalize_saved(loading.to_dict())
    result["synthetic_save"] = {
        "raw_keys": sorted(raw_saved.keys()),
        "normalized_sha256": sha256_json(normalized_saved),
        "reloaded_matches": normalized_saved == reloaded_normalized,
        "document": normalized_saved,
    }

    return result


def summarize_railway(railway: RailwaySystem) -> dict:
    return {
        "nodes": len(railway.graph.nodes),
        "edges": len(railway.graph.edges),
        "stations": len(railway.stations.all()),
        "station_names": [s.name for s in railway.stations.all()],
        "signals": len(railway.signals.all()),
        "timetables": len(railway.timetables.all()),
        "timetable_codes": [t.code for t in railway.timetables.all()],
        "trains": len(railway.trains.all()),
        "train_ids": sorted(t.id for t in railway.trains.all()),
        "junctions_count": len(railway.graph_service.junctions),
        "graph_middle": pos_dict(railway.graph_service.get_graph_middle()),
        "edge_speed_sum": sum(
            data["speed"] for _, data in railway.graph.all_edges_with_data()
        ),
        "edge_length_sum": sum(
            data["length"] for _, data in railway.graph.all_edges_with_data()
        ),
        "is_saved": railway.is_saved,
    }


def build_maps_fixture() -> dict:
    maps_dir = ROOT / "maps"
    fixture: dict = {"maps": {}}
    for path in sorted(maps_dir.glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        raw_trains = raw.get("train_repository", {}).get("trains", [])
        entry: dict = {
            "file": path.name,
            "source_keys": sorted(raw.keys()),
            "source_counts": {
                "nodes": len(raw.get("graph", {}).get("nodes", [])),
                "edges": len(raw.get("graph", {}).get("edges", [])),
                "signals": len(raw.get("signal_repository", [])),
                "timetables": len(raw.get("timetable_repository", [])),
                "trains": len(raw_trains),
            },
        }
        railway = RailwaySystem()
        load_result = attempt(lambda: railway.replace_from_dict(raw))
        entry["load_ok"] = load_result["ok"]
        if not load_result["ok"]:
            entry["error"] = load_result
            fixture["maps"][path.name] = entry
            continue

        entry["summary"] = summarize_railway(railway)
        saved = railway.to_dict()
        entry["save_key_count"] = len(saved)
        entry["saved_sha256"] = sha256_json(normalize_saved(saved))

        # Load the saved document back and verify the summary stays identical.
        # GraphAdapter.from_dict mutates its input, so pass a deep copy.
        reloaded = RailwaySystem()
        save_load = attempt(
            lambda: reloaded.replace_from_dict(copy.deepcopy(saved))
        )
        entry["reload_ok"] = save_load["ok"]
        entry["reload_summary_matches"] = (
            save_load["ok"] and summarize_railway(reloaded) == entry["summary"]
        )
        fixture["maps"][path.name] = entry
    return fixture


def build_interaction_fixture() -> dict:
    result: dict = {}

    # Camera math (no pygame import)
    camera = Camera(Position(10, 10), 1600, 900)
    camera_snapshot = {
        "initial": {
            "x": camera.x,
            "y": camera.y,
            "scale": camera.scale,
            "reset_x": camera.reset_x,
            "reset_y": camera.reset_y,
        },
        "world_to_screen_10_10": pos_dict(camera.world_to_screen(Position(10, 10))),
        "world_to_screen_11_12": pos_dict(camera.world_to_screen(Position(11, 12))),
        "screen_to_world_400_300": pos_dict(camera.screen_to_world(Position(400, 300))),
        "factor_5": camera.factor(5),
    }
    camera.zoom(Position(800, 450), 1)
    camera_snapshot["after_zoom_in"] = {
        "x": camera.x,
        "y": camera.y,
        "scale": camera.scale,
    }
    camera.zoom(Position(123, 456), -1)
    camera_snapshot["after_zoom_out"] = {
        "x": camera.x,
        "y": camera.y,
        "scale": camera.scale,
    }
    camera.start_drag(Position(100, 100))
    camera.update_drag(Position(140, 110))
    camera_snapshot["after_drag_update"] = {"x": camera.x, "y": camera.y}
    camera_snapshot["stop_drag_far"] = camera.stop_drag(Position(103, 103))
    camera_snapshot["stop_drag_near"] = camera.stop_drag(Position(101, 102))
    camera.reset()
    camera_snapshot["after_reset"] = {
        "x": camera.x,
        "y": camera.y,
        "scale": camera.scale,
        "is_reset": camera.is_reset(),
    }
    result["camera"] = camera_snapshot

    # Targets on a synthetic line
    line, nodes = make_line(7)
    line.signals.set(Pose(Node(4, 0), Direction(1, 0)))

    sim_targets = {}
    for label, pos in {
        "node_at_2_2": Position(2.2, 0.0),
        "signal_at_4_0": Position(4.1, 0.0),
        "none_far": Position(100.0, 100.0),
        "out_of_bounds": None,
    }.items():
        target = find_simulation_target(line, pos)
        sim_targets[label] = {
            "kind": target.kind.name,
            "train_id": target.train_id,
            "signal": pose_dict(target.signal.pose) if target.signal else None,
            "node": node_dict(target.node) if isinstance(target.node, Node) else (pos_dict(target.node) if target.node else None),
        }
    result["simulation_target"] = sim_targets

    track_targets = {}
    target_anchor_none = find_track_target(line, Position(2.1, 0.0), None)
    track_targets["anchor_none"] = {
        "kind": target_anchor_none.kind.name,
        "node": target_anchor_none.node.to_dict(),
        "anchor": pose_dict(target_anchor_none.anchor)
        if target_anchor_none.anchor
        else None,
    }
    anchor = Pose(Node(0, 0), Direction(1, 0))
    target_anchor_same = find_track_target(line, Position(0.1, 0.0), anchor)
    track_targets["anchor_same"] = {
        "kind": target_anchor_same.kind.name,
        "node": target_anchor_same.node.to_dict(),
    }
    target_path = find_track_target(line, Position(3.2, 0.0), anchor)
    track_targets["path"] = {
        "kind": target_path.kind.name,
        "node": target_path.node.to_dict(),
        "found_path": sorted_node_dicts(target_path.found_path)
        if target_path.found_path
        else None,
    }
    result["track_target"] = track_targets

    signal_targets = {}
    for label, pos in {
        "add_at_2": Position(2.1, 0.0),
        "toggle_at_4": Position(4.1, 0.0),
        "invalid_no_track": Position(2.1, 2.0),
    }.items():
        t = find_signal_target(line, pos)
        signal_targets[label] = {
            "kind": t.kind.name,
            "pose": pose_dict(t.pose),
            "message": t.message,
        }
    result["signal_target"] = signal_targets
    return result


def build_geometry_fixture() -> dict:
    snap_inputs = [0, 0.49, 0.5, 1.5, 2.5, -0.5, -1.5, -2.5, 3.51]
    geometry: dict = {
        "snap_to_grid": [
            {"input": v, "node": Position(v, v).snap_to_grid().to_dict()}
            for v in snap_inputs
        ],
        "python_math": [
            {
                "input": v,
                "round": round(v),
                "floor": __import__("math").floor(v),
            }
            for v in snap_inputs
        ],
        "position": {
            "distance_3_4_to_0_0": Position(3, 4).distance_to(Node(0, 0)),
            "is_within_station_rect": {
                f"{x},{y}": Position(x, y).is_within_station_rect(Node(0, 0))
                for x, y in [(0, 0), (3, 0), (3.5, 0), (4, 0), (0, 1), (0, 2)]
            },
            "distance_to_edge": Position(1, 1).distance_to_edge(
                Edge(Node(0, 0), Node(2, 0))
            ),
            "grid_edges": [
                e.to_dict() for e in Position(0.3, 0.7).get_grid_edges()
            ],
        },
        "node": {
            "direction_to": {
                f"{dx},{dy}": Node(2, 2).direction_to(Node(2 + dx, 2 + dy)).to_dict()
                for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1)]
            },
            "heuristic_0_0_to_3_4": Node(0, 0).heuristic_to(Node(3, 4)),
            "station_rects_overlap": {
                "0_0_vs_3_0": Node(0, 0).station_rects_overlap(Node(3, 0)),
                "0_0_vs_4_0": Node(0, 0).station_rects_overlap(Node(4, 0)),
                "0_0_vs_0_1": Node(0, 0).station_rects_overlap(Node(0, 1)),
            },
            "tunnel_level": Node(4, 5).tunnel_level().to_dict(),
            "toggle_level": Node(4, 5, 1).toggle_level().to_dict(),
            "to_dict": Node(1, 2, 1).to_dict(),
        },
        "direction": {
            "valid_turns": {
                f"{d.x},{d.y}": [t.to_dict() for t in d.get_valid_turns()]
                for d in [
                    Direction(-1, -1),
                    Direction(0, 0),
                    Direction(1, 0),
                    Direction(0, 1),
                ]
            },
            "opposite": Direction(1, -1).opposite().to_dict(),
            "is_zero": {
                "0,0": Direction(0, 0).is_zero(),
                "1,0": Direction(1, 0).is_zero(),
            },
        },
        "edge": {
            "a_b": edge_dict(Edge(Node(0, 0), Node(1, 1))),
            "reversed": edge_dict(Edge(Node(1, 1), Node(0, 0))),
            "equals_undirected": Edge(Node(0, 0), Node(1, 1))
            == Edge(Node(1, 1), Node(0, 0)),
            "hash_equals_undirected": hash(Edge(Node(0, 0), Node(1, 1)))
            == hash(Edge(Node(1, 1), Node(0, 0))),
            "unordered_pair": {
                "a,b": [
                    node_dict(Node(0, 0)),
                    node_dict(Node(1, 1)),
                ]
            },
            "sorted": edge_dict(Edge(Node(1, 1), Node(0, 0)).sorted()),
            "reversed_method": edge_dict(Edge(Node(0, 0), Node(1, 1)).reversed()),
            "midpoint": pos_dict(Edge(Node(0, 0), Node(2, 2)).midpoint()),
            "is_diagonal": {
                "orthogonal": Edge(Node(0, 0), Node(1, 0)).is_diagonal(),
                "diagonal": Edge(Node(0, 0), Node(1, 1)).is_diagonal(),
            },
            "direction": Edge(Node(0, 0), Node(1, 0)).direction.to_dict(),
            "tunnel_level": edge_dict(Edge(Node(0, 0), Node(1, 0)).tunnel_level()),
            "level": {
                "surface": Edge(Node(0, 0), Node(1, 0)).level,
                "mixed": Edge(Node(0, 0), Node(1, 0, 1)).level,
                "tunnel": Edge(Node(0, 0, 1), Node(1, 0, 1)).level,
            },
        },
        "pose": {
            "from_nodes": pose_dict(Pose.from_nodes(Node(0, 0), Node(1, 0))),
            "from_edge": pose_dict(Pose.from_edge(Edge(Node(0, 0), Node(1, 0)))),
            "connecting_poses": {
                "1,0_level0_only": [
                    pose_dict(p)
                    for p in Pose(Node(0, 0), Direction(1, 0)).get_connecting_poses()
                ],
                "1,0_with_other_level": [
                    pose_dict(p)
                    for p in Pose(Node(0, 0), Direction(1, 0)).get_connecting_poses(
                        other_level=True
                    )
                ],
            },
            "next_in_direction": pose_dict(
                Pose(Node(2, 2), Direction(1, 1)).get_next_in_direction()
            ),
            "previous_in_direction": pose_dict(
                Pose(Node(2, 2), Direction(1, 1)).get_previous_in_direction()
            ),
            "opposite": pose_dict(Pose(Node(2, 2), Direction(1, 1)).opposite()),
            "to_dict": Pose(Node(2, 2), Direction(1, 1)).to_dict(),
        },
    }
    return geometry


def build_config_fixture() -> dict:
    colors = {name: getattr(Color, name) for name in Color.all()}
    config_values = {
        k: getattr(Config, k)
        for k in dir(Config)
        if k.isupper() and not k.startswith("_")
    }
    return {
        "config": config_values,
        "colors": colors,
        "color_from_speed": {
            str(speed): color_from_speed(speed)
            for speed in [-5, 0, 10, 45, 80, 100, 120, 135, 150, 175, 200, 250]
        },
        "edge_action_order": [e.name for e in EdgeAction],
        "time_control_modes": {m.name: m.value for m in TimeControlMode},
        "rail_reverse": {
            "edge": edge_dict(Rail(Edge(Node(0, 0), Node(1, 0)), 100, 50).reversed().edge),
            "speed": 100,
            "length": 50,
        },
        "_note": "config values are class attributes; Color.all() order is not significant",
    }


def main() -> None:
    write_fixture("geometry.json", build_geometry_fixture())
    write_fixture("config.json", build_config_fixture())
    write_fixture("operations.json", build_operations())
    write_fixture("maps.json", build_maps_fixture())
    write_fixture("interaction.json", build_interaction_fixture())

    written = sorted(p.name for p in FIXTURES_DIR.glob("*.json"))
    print(f"Wrote {len(written)} fixtures to {FIXTURES_DIR}: {', '.join(written)}")


if __name__ == "__main__":
    main()
