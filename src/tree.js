import * as THREE from "three";

// ========== Global Parameters ==========

// Growth parameters
const PI = Math.PI;
let globalSplitDecay = 0.1; // How quickly split size decays with depth
let globalPassRatio = 0.5; // Base pass ratio (fraction of feed used by branch)
let globalConserveArea = true; // Whether to adjust pass ratio to conserve cross-sectional area
let globalLocalDepth = 2; // Depth to search for local leaf density
let globalDirectedness = 0.7; // Weight that favors growing away from crowded leaf areas

// Leaf parameters
let globalLeafMinDepth = 3; // Minimum branch depth to produce leaves
let globalLeafCount = 30; // Number of leaves per branch
let globalLeafSpread = new THREE.Vector3(1, 1, 1); // Maximum offset for leaf positions
let globalLeafSize = 0.2; // Uniform scale for each leaf

// ========== Utility Function ==========

// A simple hash function for consistent pseudo-random offsets based on a seed.
function hashRand(seed) {
  let x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

// ========== The Branch Class ==========

class Branch {
  constructor(ratio, spread, splitsize, depth = 0, parent = null) {
    // Identification and tree structure
    this.ID = 0; // Unique identifier (used for leaf hashing)
    this.leaf = true; // Flag indicating if this branch is still a leaf (unsplit)
    this.A = null; // Left child branch
    this.B = null; // Right child branch
    this.P = parent; // Parent branch

    // Growth parameters (inherited from constructor arguments)
    this.ratio = ratio; // How feed is divided between children on split
    this.spread = spread; // How far new branches deviate from parent's direction
    this.splitsize = splitsize; // Critical length for branch splitting
    this.depth = depth; // Current depth in the tree (root is 0)

    // Physical properties of the branch
    this.dir = new THREE.Vector3(0, 1, 0); // Initial growth direction (upwards)
    this.length = 0; // Current length of the branch
    this.radius = 0; // Computed radius (derived from area)
    this.area = 0.1; // Cross-sectional area (starts small)
  }

  // Grow this branch with a specified "feed" (growth resource)
  grow(feed) {
    // Update the branch's radius (area = PI * r^2)
    this.radius = Math.sqrt(this.area / PI);

    if (this.leaf) {
      // For leaf branches: increase length and then update area
      let deltaLength = Math.cbrt(feed);
      this.length += deltaLength;
      feed -= deltaLength * this.area; // Consume feed based on branch area
      this.area += feed / (this.length || 1); // Increase area from remaining feed

      // Check if the branch is long enough to split.
      // The required length decays with depth.
      if (
        this.length >
        this.splitsize * Math.exp(-globalSplitDecay * this.depth)
      ) {
        this.split();
      }
      return;
    }

    // For non-leaf (already split) branches:
    // Determine how much feed is consumed versus passed on.
    let pass = globalPassRatio;
    if (globalConserveArea) {
      pass =
        (this.A.area + this.B.area) / (this.A.area + this.B.area + this.area);
    }
    // Increase branch area (girth) and reduce feed accordingly.
    this.area += (pass * feed) / (this.length || 1);
    feed *= 1 - pass;

    if (feed < 1e-5) return; // Stop further growth if feed is too low

    // Recursively grow child branches, distributing feed according to the split ratio.
    this.A.grow(feed * this.ratio);
    this.B.grow(feed * (1 - this.ratio));
  }

  // Split the branch into two child branches.
  split() {
    this.leaf = false;
    // Create child branches inheriting the parent's growth parameters.
    this.A = new Branch(
      this.ratio,
      this.spread,
      this.splitsize,
      this.depth + 1,
      this
    );
    this.B = new Branch(
      this.ratio,
      this.spread,
      this.splitsize,
      this.depth + 1,
      this
    );
    // Set unique IDs based on binary tree numbering.
    this.A.ID = 2 * this.ID;
    this.B.ID = 2 * this.ID + 1;

    // Compute ideal new growth directions:
    // 1. Calculate a vector pointing to the region of highest local leaf density.
    let D = this.leafdensity(globalLocalDepth);
    // 2. Get a perpendicular (normal) vector to the current branch direction.
    let N = new THREE.Vector3().crossVectors(this.dir, D).normalize();
    if (N.length() === 0) {
      // Fallback if the computed normal is zero.
      N.set(1, 0, 0);
    }
    let M = N.clone().multiplyScalar(-1); // Mirror of N

    // Randomly flip to add variation.
    let flip = Math.random() < 0.5 ? 1 : -1;

    // Mix between the parent's direction and the perpendicular direction
    let ADir = new THREE.Vector3().copy(N).multiplyScalar(flip * this.spread);
    ADir.lerp(this.dir, this.ratio).normalize();

    let BDir = new THREE.Vector3().copy(M).multiplyScalar(flip * this.spread);
    BDir.lerp(this.dir, 1 - this.ratio).normalize();

    this.A.dir = ADir;
    this.B.dir = BDir;
  }

  // Compute a direction vector pointing away from dense leaf regions.
  leafdensity(searchdepth) {
    // Start with random noise
    let r = new THREE.Vector3(
      Math.random(),
      Math.random(),
      Math.random()
    ).subScalar(0.5);
    if (this.depth === 0) return r;

    // Ascend the tree to gather relative positional data (limited by searchdepth)
    let C = this;
    let rel = new THREE.Vector3();
    let depth = searchdepth;
    while (C.depth > 0 && depth-- > 0) {
      rel.add(C.dir.clone().multiplyScalar(C.length));
      C = C.P;
    }

    // Recursive helper to compute weighted average leaf position
    function leafAverage(branch) {
      if (branch.leaf) {
        return branch.dir.clone().multiplyScalar(branch.length);
      }
      let avgA = leafAverage(branch.A);
      let avgB = leafAverage(branch.B);
      return branch.dir
        .clone()
        .multiplyScalar(branch.length)
        .add(avgA.multiplyScalar(branch.ratio))
        .add(avgB.multiplyScalar(1 - branch.ratio));
    }

    let avg = leafAverage(C);
    let directed = avg.sub(rel).normalize();

    // Blend the computed direction with random noise.
    return directed
      .multiplyScalar(globalDirectedness)
      .add(r.multiplyScalar(1 - globalDirectedness));
  }
}

// ========== Helper Functions for Tree Data ==========

// Recursively traverse the tree to collect branch segments.
// Each segment has a start and end position, radius, and depth.
function constructTreeSegments(root) {
  let segments = [];
  function addBranch(b, pos) {
    let start = pos.clone();
    let end = pos.clone().add(b.dir.clone().multiplyScalar(b.length));
    segments.push({
      start: start,
      end: end,
      radius: b.radius,
      depth: b.depth,
    });
    if (!b.leaf) {
      addBranch(b.A, end);
      addBranch(b.B, end);
    }
  }
  addBranch(root, new THREE.Vector3(0, 0, 0));
  return segments;
}

// Recursively traverse the tree to generate transformation matrices for leaves.
// These matrices are created using translation and uniform scaling.
function constructLeafMatrices(root) {
  let leafMatrices = [];
  function addLeaf(b, pos) {
    if (b.leaf) {
      if (b.depth < globalLeafMinDepth) return;
      for (let i = 0; i < globalLeafCount; i++) {
        let offset = new THREE.Vector3(
          (hashRand(b.ID + i) - 0.5) * globalLeafSpread.x,
          (hashRand(b.ID + i + globalLeafCount) - 0.5) * globalLeafSpread.y,
          (hashRand(b.ID + i + 2 * globalLeafCount) - 0.5) * globalLeafSpread.z
        );
        let leafPos = pos.clone().add(offset);
        let matrix = new THREE.Matrix4().makeTranslation(
          leafPos.x,
          leafPos.y,
          leafPos.z
        );
        matrix.scale(
          new THREE.Vector3(globalLeafSize, globalLeafSize, globalLeafSize)
        );
        leafMatrices.push(matrix);
      }
      return;
    }
    let end = pos.clone().add(b.dir.clone().multiplyScalar(b.length));
    addLeaf(b.A, end);
    addLeaf(b.B, end);
  }
  addLeaf(root, new THREE.Vector3(0, 0, 0));
  return leafMatrices;
}

/**
 * New Helper Function: constructBillboardLeafMatrices
 *
 * This function wraps constructLeafMatrices and then transforms each leaf's matrix
 * into a billboard matrix so that the leaves always face the camera.
 *
 * @param {Branch} root - The root of the procedural tree.
 * @param {THREE.Camera} camera - The camera used to determine billboard orientation.
 * @param {number} leafSize - Uniform scale for the leaves.
 * @returns {Array} Array of billboard transformation matrices.
 */
function constructBillboardLeafMatrices(root, camera, leafSize) {
  const baseMatrices = constructLeafMatrices(root);
  let billboardMatrices = [];
  for (const baseMatrix of baseMatrices) {
    let pos = new THREE.Vector3();
    pos.setFromMatrixPosition(baseMatrix);
    let billboardMatrix = new THREE.Matrix4();
    // Use the camera's quaternion so that the leaf faces the camera.
    billboardMatrix.compose(
      pos,
      camera.quaternion,
      new THREE.Vector3(leafSize, leafSize, leafSize)
    );
    billboardMatrices.push(billboardMatrix);
  }
  return billboardMatrices;
}

// ========== Optional: Export Functions ==========
// If using a module system, export the functions you need.
export {
  Branch,
  constructTreeSegments,
  constructLeafMatrices,
  constructBillboardLeafMatrices,
  hashRand,
};
