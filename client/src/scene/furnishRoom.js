import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

function surfaceTexture(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d");
  const pixels = context.createImageData(256, 256);
  const base = {
    wood: [148, 106, 71],
    linen: [220, 207, 186],
    stone: [178, 171, 154],
  }[kind];

  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const grain =
        kind === "wood"
          ? Math.sin(y * 0.59 + 1.8 * Math.sin(x * 0.045 + y * 0.028)) * 10
          : kind === "stone"
            ? Math.pow(
                Math.abs(Math.sin(x * 0.041 + y * 0.018 + Math.sin(y * 0.065))),
                18,
              ) * -26
            : ((x % 3 === 0) + (y % 3 === 0)) * -9;
      const noise = (((x * 1523) ^ (y * 7919)) % 13) - 6;
      const index = (y * 256 + x) * 4;
      base.forEach((channel, i) => {
        pixels.data[index + i] = channel + grain + noise;
      });
      pixels.data[index + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function furnishRoom(scene, { family, suite, onTextureReady }) {
  let disposed = false;
  const textures = ["wood", "linen", "stone"].map(surfaceTexture);
  const [wood, linen, stone] = textures;
  const shadeSize = 96;
  const shadeCanvas = document.createElement("canvas");
  shadeCanvas.width = shadeCanvas.height = shadeSize;
  const context = shadeCanvas.getContext("2d");
  const center = shadeSize / 2;
  const gradient = context.createRadialGradient(
    center,
    center,
    0,
    center,
    center,
    center,
  );
  gradient.addColorStop(0, "rgba(38, 29, 23, 0.68)");
  gradient.addColorStop(0.64, "rgba(38, 29, 23, 0.24)");
  gradient.addColorStop(1, "rgba(38, 29, 23, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, shadeSize, shadeSize);
  const contactMap = new THREE.CanvasTexture(shadeCanvas);
  contactMap.colorSpace = THREE.SRGBColorSpace;
  textures.push(contactMap);
  const materials = new Map();
  function finish(color, map, roughness = 0.79, metalness = 0) {
    const key = [color, map?.uuid, roughness, metalness].join("-");
    if (!materials.has(key)) {
      materials.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          map,
          roughness,
          metalness,
          bumpMap: map,
          bumpScale: map ? 0.014 : 0,
        }),
      );
    }
    return materials.get(key);
  }
  const oak = finish("#fff0df", wood);
  const darkWood = finish("#84735f", wood);
  const fabric = finish("#fff8ee", linen);
  const accent = finish(suite ? "#9c5541" : family ? "#62858b" : "#74836c", linen);
  const plaster = finish("#d0c4b3");
  const grout = finish("#a39482");
  const brass = finish("#c49453", null, 0.28, 0.63);
  const tile = finish("#ece8df", stone, 0.44);
  const porcelain = finish("#efebe3", null, 0.25);
  const glass = new THREE.MeshStandardMaterial({
    color: "#b5d4d7",
    roughness: 0.12,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  materials.set("glass", glass);
  const contact = new THREE.MeshBasicMaterial({
    map: contactMap,
    transparent: true,
    depthWrite: false,
  });
  materials.set("contact shadows", contact);
  const fixture = new THREE.MeshStandardMaterial({
    color: "#fff0d5",
    emissive: "#ffd9a2",
    emissiveIntensity: 1.8,
  });
  materials.set("light fixture", fixture);

  function place(shape, material, x, y, z, parent = scene) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.castShadow =
      material !== glass && material !== contact && material !== fixture;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function box(x, y, z, w, h, d, material, radius = 0, parent) {
    return place(
      radius
        ? new RoundedBoxGeometry(w, h, d, 3, radius)
        : new THREE.BoxGeometry(w, h, d),
      material,
      x,
      y,
      z,
      parent,
    );
  }
  function cylinder(x, y, z, r, height, material, parent) {
    return place(
      new THREE.CylinderGeometry(r, r, height, 28),
      material,
      x,
      y,
      z,
      parent,
    );
  }

  function contactShadow(x, z, width, depth, height) {
    const mesh = place(new THREE.PlaneGeometry(width, depth), contact, x, height, z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = false;
  }

  box(0, -0.12, 1, 10, 0.24, 10, darkWood).castShadow = false;
  for (let row = 0; row < 25; row++) {
    const offset = row % 2 ? 0.75 : 0;
    for (let col = 0; col < 4; col++) {
      const left = Math.max(-5, -5.75 + col * 2.7 + offset);
      const right = Math.min(5, -5.75 + (col + 1) * 2.7 + offset);
      if (right > left)
        box(
          (right + left) / 2,
          -0.013,
          -3.8 + row * 0.4,
          right - left - 0.012,
          0.03,
          0.39,
          oak,
        ).castShadow = false;
    }
  }

  const ceiling = new THREE.Group();
  scene.add(ceiling);
  box(0, 2.91, 0, 10, 0.12, 8, plaster, 0, ceiling);
  box(-4.96, 1.43, 0, 0.14, 2.86, 8, plaster);
  box(4.96, 1.43, 0, 0.14, 2.86, 8, plaster);
  box(0, 0.22, -3.98, 10, 0.44, 0.13, plaster);
  box(0, 2.77, -3.98, 10, 0.25, 0.13, plaster);
  box(3.54, 1.51, -3.98, 2.85, 2.15, 0.13, plaster);
  for (const x of [-4.87, -3.1, -1.35, 0.4, 2.12]) {
    box(x, 1.53, -3.97, 0.07, 2.19, 0.12, darkWood);
  }
  for (const edge of [-4.67, 1.83]) {
    for (let fold = 0; fold < 5; fold++) {
      const x = edge + (fold - 2) * 0.09;
      cylinder(x, 1.52, -3.81 + (fold % 2) * 0.031, 0.065, 2.37, fabric);
    }
  }
  const view = new THREE.MeshBasicMaterial({ toneMapped: false });
  materials.set("landscape", view);
  const landscape = place(new THREE.PlaneGeometry(16.5, 9.3), view, -1.2, 1.7, -7.3);
  landscape.castShadow = false;
  landscape.receiveShadow = false;
  view.color.set("#839d9a");
  new THREE.TextureLoader().load(
    "/lodge/mountain-lake.jpg",
    (texture) => {
      if (disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = THREE.SRGBColorSpace;
      view.map = texture;
      view.color.set("#ffffff");
      view.needsUpdate = true;
      textures.push(texture);
      onTextureReady();
    },
    undefined,
    () => {},
  );

  for (const [left, right] of [
    [-5, -0.64],
    [0.64, 5],
  ]) {
    box((left + right) / 2, 1.43, 3.98, right - left, 2.86, 0.15, plaster).castShadow =
      false;
  }
  box(0, 2.62, 3.98, 1.28, 0.48, 0.16, darkWood);
  for (const x of [-0.65, 0.65]) box(x, 1.2, 3.98, 0.09, 2.4, 0.22, oak);
  const door = new THREE.Group();
  door.position.set(-0.6, 0.03, 3.98);
  scene.add(door);
  box(0.6, 1.16, 0, 1.2, 2.32, 0.08, oak, 0.02, door);
  box(1.05, 1.04, 0.085, 0.16, 0.04, 0.09, brass, 0.01, door);
  box(-1.17, 1.43, 5, 0.14, 2.86, 2.12, plaster).castShadow = false;
  box(1.17, 1.43, 5, 0.14, 2.86, 2.12, plaster).castShadow = false;
  box(0.88, 1.56, 4.12, 0.35, 0.2, 0.04, brass);

  box(2.08, 1.43, -1.08, 0.14, 2.86, 5.84, plaster);
  box(2.08, 1.43, 3.65, 0.14, 2.86, 0.7, plaster);
  box(2.08, 2.59, 2.56, 0.14, 0.54, 1.49, plaster);
  box(3.52, 0.015, 0, 2.77, 0.057, 7.8, tile);
  for (let row = 0; row < 12; row++) {
    box(3.52, 0.045, -3.6 + row * 0.66, 2.76, 0.003, 0.008, grout).castShadow = false;
  }
  for (const x of [2.82, 3.52, 4.22]) {
    box(x, 0.045, 0, 0.008, 0.003, 7.8, grout).castShadow = false;
  }
  contactShadow(4.39, 1.23, 1.38, 2.05, 0.049);
  box(4.46, 0.48, 1.23, 0.87, 0.84, 1.56, darkWood, 0.04);
  box(4.43, 0.93, 1.23, 0.94, 0.1, 1.64, tile, 0.02);
  box(4.39, 1.01, 1.23, 0.62, 0.13, 0.5, porcelain, 0.07);
  cylinder(4.73, 1.12, 1.23, 0.024, 0.26, brass);
  box(4.87, 1.86, 1.23, 0.055, 0.94, 1.2, brass, 0.025);
  box(4.827, 1.86, 1.23, 0.04, 0.85, 1.11, finish("#9daaa9", null, 0.095, 0.65));
  box(3.55, 0.12, -2.7, 2.4, 0.17, 1.65, porcelain, 0.07);
  box(3.93, 1.1, -1.87, 1.85, 2.15, 0.028, glass);
  box(3.0, 1.1, -1.87, 0.055, 2.22, 0.06, brass);
  cylinder(4.77, 2.23, -2.72, 0.19, 0.045, brass);
  const toilet = new THREE.Group();
  toilet.position.set(4.59, 0.047, -0.91);
  toilet.rotation.y = -Math.PI / 2;
  scene.add(toilet);
  box(0, 0.23, 0.027, 0.29, 0.46, 0.47, porcelain, 0.1, toilet);
  box(0, 0.5, -0.16, 0.45, 0.64, 0.19, porcelain, 0.052, toilet);
  box(0, 0.825, -0.16, 0.45, 0.032, 0.19, porcelain, 0.016, toilet);
  cylinder(0, 0.846, -0.16, 0.027, 0.01, brass, toilet);
  const bowlProfile = [
    [0, 0.31],
    [0.13, 0.32],
    [0.2, 0.36],
    [0.222, 0.43],
    [0.223, 0.46],
    [0.177, 0.465],
    [0.164, 0.42],
    [0.104, 0.35],
    [0, 0.34],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  const bowl = place(
    new THREE.LatheGeometry(bowlProfile, 48),
    porcelain,
    0,
    0,
    0.18,
    toilet,
  );
  bowl.scale.z = 1.34;
  contactShadow(4.42, -0.91, 1.21, 0.94, 0.05);

  box(-2.65, 0.043, 0.35, 4.25, 0.045, 4.28, fabric, 0.02);
  function bed(x, width) {
    contactShadow(x, -0.7, width + 0.65, 3.05, 0.068);
    box(x, 0.28, -0.7, width + 0.15, 0.39, 2.58, darkWood, 0.07);
    box(x, 0.52, -0.7, width, 0.25, 2.48, fabric, 0.085);
    box(x, 0.8, -2.01, width + 0.13, 1.42, 0.16, accent, 0.057);
    box(x, 0.68, -0.32, width + 0.06, 0.17, 1.54, fabric, 0.08);
    box(x, 0.765, 0.24, width + 0.07, 0.09, 0.48, accent, 0.048);
    for (const side of [-1, 1]) {
      box(
        x + side * width * 0.24,
        0.73,
        -1.55,
        width * 0.43,
        0.21,
        0.51,
        fabric,
        0.1,
      ).rotation.x = -0.19;
    }
  }
  if (family) {
    bed(-4.03, 1.18);
    bed(-2.55, 1.18);
  } else {
    bed(-3.18, suite ? 2.23 : 1.85);
  }
  box(-1.38, 0.31, -1.62, 0.65, 0.58, 0.55, darkWood, 0.035);
  cylinder(-1.38, 0.74, -1.62, 0.025, 0.28, brass);
  place(new THREE.CylinderGeometry(0.14, 0.24, 0.23, 28), fabric, -1.38, 0.93, -1.62);
  box(1.08, 0.42, -2.67, 1.07, 0.48, 0.99, accent, 0.14).rotation.y = 0.24;
  box(1.1, 0.77, -3.13, 1.05, 0.63, 0.2, accent, 0.08).rotation.y = 0.24;
  cylinder(0.65, 0.41, -1.52, 0.36, 0.09, oak);
  cylinder(0.65, 0.2, -1.52, 0.095, 0.34, brass);
  box(-3.63, 0.77, 3.1, 1.58, 0.105, 0.62, oak, 0.03);
  for (const x of [-4.34, -2.93]) box(x, 0.38, 3.1, 0.08, 0.76, 0.5, darkWood);
  box(-3.68, 0.48, 2.51, 0.54, 0.19, 0.49, accent, 0.05);
  box(-3.68, 0.24, 2.51, 0.38, 0.43, 0.36, darkWood);
  const lamp = new THREE.PointLight(0xffbd83, 12, 3.8);
  lamp.position.set(-1.38, 0.91, -1.62);
  scene.add(lamp);

  const windowBounce = new THREE.PointLight(0xaecff5, 17, 7);
  windowBounce.position.set(-1.7, 1.94, -3.48);
  scene.add(windowBounce);

  cylinder(3.72, 2.82, -0.3, 0.16, 0.047, fixture, ceiling);
  const bathroom = new THREE.SpotLight(0xffe4c9, 50, 7, 0.92, 0.66);
  bathroom.position.set(3.72, 2.79, -0.3);
  bathroom.target.position.set(4.1, 0, -0.68);
  bathroom.castShadow = true;
  bathroom.shadow.mapSize.set(1024, 1024);
  bathroom.shadow.camera.near = 0.3;
  bathroom.shadow.camera.far = 7;
  bathroom.shadow.normalBias = 0.016;
  bathroom.shadow.radius = 2;
  scene.add(bathroom, bathroom.target);

  for (const z of [0.57, 1.89]) {
    box(4.812, 1.85, z, 0.033, 0.78, 0.03, fixture, 0.012);
  }
  const mirrorLight = new THREE.PointLight(0xffebd4, 9, 3.1);
  mirrorLight.position.set(4.55, 1.89, 1.23);
  scene.add(mirrorLight);

  const hall = new THREE.PointLight(0xffcd90, 18, 4.8);
  hall.position.set(0, 2.5, 4.7);
  scene.add(hall);

  return {
    ceiling,
    door,
    landscape,
    dispose() {
      disposed = true;
      textures.forEach((texture) => texture.dispose());
      materials.forEach((material) => material.dispose());
      bathroom.shadow.dispose();
      scene.traverse((object) => object.geometry?.dispose());
    },
  };
}
