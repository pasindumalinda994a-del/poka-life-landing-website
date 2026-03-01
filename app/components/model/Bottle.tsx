
import React from "react";
import { useGLTF, Center } from "@react-three/drei";

// Use a minimal prop type to avoid tight coupling to @react-three/fiber types
type GroupLikeProps = {
  position?: [number, number, number];
  scale?: [number, number, number];
  rotation?: [number, number, number];
} & Record<string, unknown>;

export function Model(props: GroupLikeProps) {
  const { nodes, materials } = useGLTF("/model/POKA_King_Coconut_Original.glb") as any;
  return (
    <Center>
      <group {...props} dispose={null}>
        <mesh
          castShadow
          receiveShadow
          geometry={nodes.Cylinder001001.geometry}
          material={materials.Material}
          position={[-0.872, 10.144, -3.32]}
          rotation={[-Math.PI, 0.049, -Math.PI]}
          scale={[0.01, 0.012, 0.01]}
        />
        <mesh
          castShadow
          receiveShadow
          geometry={nodes.Object.geometry}
          material={materials["Liquid Glass"]}
          position={[-0.88, -0.03, -3.323]}
          rotation={[-Math.PI, 0.049, -Math.PI]}
          scale={[0.028, 0.138, 0.028]}
        />
        <mesh
          castShadow
          receiveShadow
          geometry={nodes.Object001001.geometry}
          material={materials["02 - Default.001"]}
          position={[-0.88, -0.03, -3.323]}
          rotation={[-Math.PI, 0.049, -Math.PI]}
          scale={[0.029, 0.14, 0.029]}
        />
      </group>
    </Center>
  );
}

useGLTF.preload("/model/POKA_King_Coconut_Original.glb");