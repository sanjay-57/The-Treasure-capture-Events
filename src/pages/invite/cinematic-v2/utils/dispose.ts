import * as THREE from "three"

/**
 * Recursively disposes Three.js geometries, materials, and attached textures
 * when a v2 scene unmounts, preventing WebGL memory and context leaks.
 */
export function disposeObject3D(root: THREE.Object3D | null | undefined): void {
  if (!root) return
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) {
      mesh.geometry.dispose()
    }
    const mat = mesh.material
    if (Array.isArray(mat)) {
      for (const m of mat) disposeMaterial(m)
    } else if (mat) {
      disposeMaterial(mat)
    }
  })
}

function disposeMaterial(material: THREE.Material): void {
  for (const value of Object.values(material)) {
    if (value && typeof value === "object" && "isTexture" in value && (value as THREE.Texture).isTexture) {
      ;(value as THREE.Texture).dispose()
    }
  }
  material.dispose()
}
