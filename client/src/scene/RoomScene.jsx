import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { categoryName, roomPhoto } from "../lib/hotel";
import { furnishRoom } from "./furnishRoom";

const lobby = { position: [0, 1.61, 5.72], look: [0, 1.35, 3.97] };
const threshold = { position: [0, 1.61, 3.6], look: [-0.7, 1.32, -1.1] };
const junction = { position: [0, 1.61, 2.61], look: [-2.7, 1.03, -0.6] };
const bathEntry = { position: [1.47, 1.61, 2.63], look: [3.42, 1.46, 2.55] };
const bathroom = { position: [3.42, 1.63, 2.58], look: [4.05, 1.07, -0.66] };
const stops = [
  { label: "Entrance", position: lobby.position, look: lobby.look, path: [] },
  {
    label: "Bedroom",
    position: [-0.52, 1.61, 1.57],
    look: [-3.08, 0.93, -0.67],
    path: [],
  },
  {
    label: "Lake view",
    position: [-0.5, 1.61, -2.91],
    look: [-0.79, 1.5, -6.1],
    path: [],
  },
  {
    label: "Bathroom",
    position: bathroom.position,
    look: bathroom.look,
    path: [bathEntry],
  },
  { label: "Floor plan", position: [0, 14.8, 0.03], look: [0, 0, 0], path: [] },
];

export default function RoomScene({ room }) {
  const host = useRef(null);
  const cameraActions = useRef(null);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState(0);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const surface = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      const fallback = requestAnimationFrame(() => setFailed(true));
      return () => cancelAnimationFrame(fallback);
    }

    const canvas = renderer.domElement;
    surface.appendChild(canvas);
    canvas.setAttribute("aria-label", "3D interior");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#898a7c");
    const camera = new THREE.PerspectiveCamera(55, 1, 0.045, 70);
    scene.add(new THREE.HemisphereLight(0xdce8f2, 0x8c705d, 0.94));
    const sun = new THREE.DirectionalLight(0xffe2ba, 3.1);
    sun.position.set(-5.8, 4.7, -8.9);
    sun.target.position.set(-1.15, 0.65, 0.15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -6.5,
      right: 6.5,
      top: 5.5,
      bottom: -5.5,
      near: 0.5,
      far: 24,
    });
    sun.shadow.bias = -0.00015;
    sun.shadow.normalBias = 0.022;
    sun.shadow.radius = 2;
    scene.add(sun, sun.target);

    const category = categoryName(room.category.name);
    const render = () => renderer.render(scene, camera);
    const renderDoor = () => {
      renderer.shadowMap.needsUpdate = true;
      render();
    };
    const model = furnishRoom(scene, {
      family: category === "Family",
      suite: category === "Suite",
      onTextureReady: render,
    });
    const helper = new THREE.Object3D();
    const position = new THREE.Vector3();
    const target = new THREE.Vector3();
    const angle = new THREE.Quaternion();
    const rotation = new THREE.Euler(0, 0, 0, "YXZ");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let index = 0;
    let timeline;
    let pointer;
    let entering = false;

    function apply(stop) {
      camera.position.fromArray(stop.position);
      camera.lookAt(...stop.look);
    }

    function resize() {
      const { clientWidth: width, clientHeight: height } = surface;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.fov = width < 560 ? (index === 4 ? 75 : 69) : 55;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      render();
    }

    function go(next) {
      if (next === index || entering) return;
      const previous = index;
      const destination = stops[next];
      const aerial = next === 4 || previous === 4;
      const route = aerial
        ? [destination]
        : [
            ...(previous === 0 ? [threshold] : stops[previous].path.toReversed()),
            junction,
            ...(next === 0 ? [threshold] : destination.path),
            destination,
          ];
      index = next;
      pointer = undefined;
      model.ceiling.visible = !aerial;
      model.landscape.visible = !aerial;
      renderer.shadowMap.needsUpdate = true;
      if (reducedMotion.matches) {
        model.door.rotation.y = next === 0 ? 0 : 1.48;
        renderer.shadowMap.needsUpdate = true;
        apply(destination);
        model.ceiling.visible = next !== 4;
        model.landscape.visible = next !== 4;
        resize();
        setCurrent(next);
        return;
      }

      entering = true;
      setMoving(true);
      setCurrent(next);
      timeline = gsap.timeline({
        onComplete: () => {
          entering = false;
          model.ceiling.visible = next !== 4;
          model.landscape.visible = next !== 4;
          renderer.shadowMap.needsUpdate = true;
          resize();
          setMoving(false);
        },
      });
      if (previous === 0 && !aerial) {
        timeline.to(model.door.rotation, {
          y: 1.48,
          duration: 0.6,
          ease: "power2.inOut",
          onUpdate: renderDoor,
        });
      } else {
        model.door.rotation.y = 1.48;
        renderer.shadowMap.needsUpdate = true;
      }
      for (const stop of route) {
        const progress = { value: 0 };
        const from = new THREE.Vector3();
        const facing = new THREE.Quaternion();
        timeline.to(progress, {
          value: 1,
          duration: aerial ? 1.05 : stop === destination ? 0.7 : 0.45,
          ease: "power2.inOut",
          onStart: () => {
            from.copy(camera.position);
            facing.copy(camera.quaternion);
            position.fromArray(stop.position);
            target.fromArray(stop.look);
            helper.position.copy(position);
            helper.lookAt(target);
            angle.copy(helper.quaternion).multiply(new THREE.Quaternion(0, 1, 0, 0));
          },
          onUpdate: () => {
            camera.position.lerpVectors(from, position, progress.value);
            camera.quaternion.slerpQuaternions(facing, angle, progress.value);
            render();
          },
        });
      }
      if (next === 0) {
        timeline.to(model.door.rotation, {
          y: 0,
          duration: 0.5,
          ease: "power2.inOut",
          onUpdate: renderDoor,
        });
      }
    }

    function startLooking(event) {
      if (entering || index === 4 || event.button !== 0) return;
      pointer = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      canvas.classList.add("is-dragging");
    }
    function lookAround(event) {
      if (!pointer) return;
      rotation.setFromQuaternion(camera.quaternion, "YXZ");
      rotation.y += (event.clientX - pointer.x) * 0.004;
      rotation.x = THREE.MathUtils.clamp(
        rotation.x + (event.clientY - pointer.y) * 0.004,
        -1.25,
        1.25,
      );
      camera.quaternion.setFromEuler(rotation);
      pointer = { x: event.clientX, y: event.clientY };
      render();
    }
    function stopLooking() {
      pointer = undefined;
      canvas.classList.remove("is-dragging");
    }

    cameraActions.current = go;
    apply(lobby);
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    resize();
    canvas.addEventListener("pointerdown", startLooking);
    canvas.addEventListener("pointermove", lookAround);
    canvas.addEventListener("lostpointercapture", stopLooking);

    return () => {
      timeline?.kill();
      observer.disconnect();
      model.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      canvas.remove();
      cameraActions.current = null;
    };
  }, [room]);

  const station = stops[current];
  return (
    <section className="tour">
      <div className="scene-frame" ref={host}>
        {failed && <img src={roomPhoto(room)} alt="Room photograph" />}
        {!failed && <div className="scene-label">{station.label}</div>}
        {!failed && current === 0 && (
          <button
            className="pill scene-enter"
            disabled={moving}
            onClick={() => cameraActions.current?.(1)}
          >
            Open door & enter →
          </button>
        )}
      </div>
      <div className="tour-tools">
        <p>
          {failed
            ? "3D is unavailable on this device."
            : "Drag to look around. Choose a stop to move through the room."}
        </p>
        {!failed && (
          <div className="tour-stops" aria-label="Tour stops">
            {stops.map((stop, i) => (
              <button
                key={stop.label}
                aria-pressed={current === i}
                disabled={moving}
                onClick={() => cameraActions.current?.(i)}
              >
                {stop.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <small>Illustrative interior and layout.</small>
    </section>
  );
}
