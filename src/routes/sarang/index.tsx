import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/sarang/")({
  beforeLoad: () => {
    throw redirect({ to: "/sarang/dashboard" });
  },
  component: () => null,
});
