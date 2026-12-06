import { createFileRoute } from "@tanstack/react-router";
import { MyList } from "@/components/MyList";

export const Route = createFileRoute("/my-list")({
  head: () => ({ meta: [{ title: "Shopping Cart — Vapor Lane" }] }),
  component: MyListPage,
});

function MyListPage() {
  return <MyList />;
}
