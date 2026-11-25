import type { Route } from "./+types/home";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Ecoscope" }];
}

export default function Home() {
  return (
    <main className="container mx-auto p-4 pt-16">
      <h1 className="text-3xl font-bold">Ecoscope</h1>
    </main>
  );
}
