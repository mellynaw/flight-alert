import type { Metadata } from "next";
import { DemoDesk } from "./DemoDesk";

export const metadata: Metadata = {
  title: "Demonstração | Flight Alert",
  description: "Escolha um destino e um preço máximo e veja quando o Flight Alert avisaria. Preços inventados.",
};

export default function DemoPage() {
  return <DemoDesk />;
}
