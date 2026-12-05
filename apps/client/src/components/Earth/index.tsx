import { lazy, memo, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

const CitiesMain = lazy(() => import("./Cities"));
const EarthModelMain = lazy(() => import("./EarthModel"));

const Experince = () => {
  return (
    <Suspense fallback={null}>
      <EarthModelMain />
      <CitiesMain />
    </Suspense>
  );
};

const EarthMain = () => {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.5]}>
      <Experince />
      <OrbitControls enablePan={false} maxDistance={4.8} minDistance={2.2} />
    </Canvas>
  );
};

export default memo(EarthMain);
