import {
  Branch,
  constructTreeSegments,
  constructLeafMatrices,
} from "./tree.js";

// ========== Test Script for Tree Generation ==========

// tree_tester.js
// ========== Test Script for Procedural Tree Growth ==========

// Global test parameters
let growthRate = 1.0; // Amount of "feed" given to the tree at each update
let paused = false; // Pause flag (set to true to stop growth)
let timestamp = 0; // Simple counter to mark each update

// Create the root branch with desired parameters (ratio, spread, splitsize)
let root = new Branch(0.6, 0.5, 5.0); // Example values

// Update function: grow the tree and output the current state
function updateTree() {
  if (!paused) {
    // Grow the tree by feeding the root branch.
    root.grow(growthRate);
    timestamp++;

    // Get branch segments and leaf matrices from the tree
    let segments = constructTreeSegments(root);
    let leaves = constructLeafMatrices(root);

    // Clear the console for easier viewing (optional)
    console.clear();

    // Output the current timestamp and tree structure
    console.log("=== Timestamp:", timestamp, "===");
    console.log("Root Branch:", root);
    console.log("Number of Branch Segments:", segments.length);
    console.log("Branch Segments:", segments);
    console.log("Number of Leaf Matrices:", leaves.length);
    // Uncomment the line below to print details of leaf matrices if desired.
    // console.log("Leaf Matrices:", leaves);
  }
}

// Set up a continuous update loop (every 500ms)
setInterval(updateTree, 5000);
