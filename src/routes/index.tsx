import { createFileRoute } from "@tanstack/react-router";
import { SpiderApp } from "@/components/spider/app";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <SpiderApp />;
}
