import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

// Import the necessary functions from tree.js:
import {
  Branch,
  constructTreeSegments,
  constructBillboardLeafMatrices,
} from "./tree.js";

/**
 * Base Setup
 */
// Canvas & Scene
const canvas = document.querySelector("canvas.webgl");
const scene = new THREE.Scene();

// Sizes
const sizes = {
  width: window.innerWidth,
  height: window.innerHeight,
};

// Camera
const camera = new THREE.PerspectiveCamera(
  75,
  sizes.width / sizes.height,
  0.1,
  1000
);
camera.position.set(10, 50, 10);
scene.add(camera);

// Controls
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;

// Renderer
const renderer = new THREE.WebGLRenderer({ canvas: canvas });
renderer.setSize(sizes.width, sizes.height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Handle Resize
window.addEventListener("resize", () => {
  sizes.width = window.innerWidth;
  sizes.height = window.innerHeight;

  camera.aspect = sizes.width / sizes.height;
  camera.updateProjectionMatrix();

  renderer.setSize(sizes.width, sizes.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// Global flag to pause growth/updates when "p" is pressed.
let paused = false;
window.addEventListener("keydown", (event) => {
  if (event.key === "p" || event.key === "P") {
    paused = !paused;
  }
});

/**
 * Tree & Leaf Setup
 */
// Global taper factor: the top radius of each branch is (radius * taper)
const taper = 0.525;

// Create the tree root (parameters: ratio, spread, splitsize)
let root = new Branch(0.4, 0.2, 2.2);
const growthRate = 0.075; // Feed per tick

// Create groups to hold branch meshes and leaf meshes.
let branchGroup = new THREE.Group();
scene.add(branchGroup);

let leafMeshGroup = new THREE.Group();
scene.add(leafMeshGroup);

// Load the custom PNG for leaves.
const textureLoader = new THREE.TextureLoader();
const leafTexture = textureLoader.load("../data/duck.png");
leafTexture.colorSpace = THREE.SRGBColorSpace;

// We'll use a constant leaf scale (matching what tree.js uses internally)
const leafScale = 0.2;

/**
 * Tick Function: Grow tree, update branches and leaves, render the scene.
 */
const clock = new THREE.Clock();
let timestamp = 0;

const tick = () => {
  controls.update();

  if (!paused) {
    // Grow the tree by feeding the root.
    root.grow(growthRate);
    timestamp++;

    // Remove the previous branchGroup from the scene.
    scene.remove(branchGroup);
    branchGroup.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    branchGroup = new THREE.Group();

    // Construct branch segments from the tree.
    const segments = constructTreeSegments(root);

    // For each segment, create a tapered cylinder.
    segments.forEach((segment) => {
      const start = segment.start;
      const end = segment.end;
      const direction = new THREE.Vector3().subVectors(end, start);
      const length = direction.length();
      if (length === 0) return;

      // Bottom radius: branch radius; Top radius: branch radius * taper factor.
      const bottomRadius = segment.radius;
      const topRadius = segment.radius * taper;
      const geometry = new THREE.CylinderGeometry(
        topRadius,
        bottomRadius,
        length,
        8,
        1,
        false
      );
      const material = new THREE.MeshBasicMaterial({ color: "white" });
      const cylinder = new THREE.Mesh(geometry, material);

      // Position the cylinder midway between start and end.
      const midPoint = new THREE.Vector3()
        .addVectors(start, end)
        .multiplyScalar(0.5);
      cylinder.position.copy(midPoint);

      // Align the cylinder to the branch direction (default Y-up).
      cylinder.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        direction.normalize()
      );

      branchGroup.add(cylinder);
    });
    scene.add(branchGroup);

    // --- Leaves ---
    // Remove previous leaf instanced mesh (if any).
    scene.remove(leafMeshGroup);
    if (leafMeshGroup.children.length) {
      leafMeshGroup.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
    }
    leafMeshGroup = new THREE.Group();

    // Get billboard leaf transformation matrices from the tree.
    const billboardMatrices = constructBillboardLeafMatrices(
      root,
      camera,
      leafScale
    );

    // Create an InstancedMesh for leaves.
    if (billboardMatrices.length > 0) {
      const leafGeometry = new THREE.BoxGeometry();
      const leafMaterial = new THREE.MeshBasicMaterial({
        color: "red",
        transparent: true,
        side: THREE.DoubleSide,
      });
      const instancedLeaves = new THREE.InstancedMesh(
        leafGeometry,
        leafMaterial,
        billboardMatrices.length
      );

      // For each instance, set its billboard transformation matrix.
      for (let i = 0; i < billboardMatrices.length; i++) {
        instancedLeaves.setMatrixAt(i, billboardMatrices[i]);
      }
      leafMeshGroup.add(instancedLeaves);
    }
    scene.add(leafMeshGroup);
  }

  renderer.render(scene, camera);
  window.requestAnimationFrame(tick);
};

tick();
