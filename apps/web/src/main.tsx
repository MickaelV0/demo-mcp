import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
} from "@tanstack/react-router";
import { AuthGate } from "./components/AuthGate";
import { HomePage } from "./routes/HomePage";
import { NotesPage } from "./routes/NotesPage";
import { NoteDetailPage } from "./routes/NoteDetailPage";
import { NewNotePage } from "./routes/NewNotePage";
import { LinksPage } from "./routes/LinksPage";
import { NewLinkPage } from "./routes/NewLinkPage";
import { McpPage } from "./routes/McpPage";
import "./styles.css";

const queryClient = new QueryClient();

function Shell() {
  return (
    <div className="shell">
      <header className="top">
        <Link to="/" className="brand">
          demo-mcp
        </Link>
        <nav>
          <Link to="/notes">Notes</Link>
          <Link to="/notes/new">+ Note</Link>
          <Link to="/links">Links</Link>
          <Link to="/links/new">+ Link</Link>
          <Link to="/mcp">MCP</Link>
        </nav>
      </header>
      <main>
        <AuthGate>
          <Outlet />
        </AuthGate>
      </main>
      <footer className="foot">
        Private POC · API key auth · OKF + links · 3 add + 3 mod / min / IP
      </footer>
    </div>
  );
}

const rootRoute = createRootRoute({ component: Shell });

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
});
const notesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/notes",
  component: NotesPage,
});
const notesNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/notes/new",
  component: NewNotePage,
});
const noteDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/notes/$id",
  component: NoteDetailPage,
});
const linksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/links",
  component: LinksPage,
});
const linksNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/links/new",
  component: NewLinkPage,
});
const mcpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/mcp",
  component: McpPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  notesRoute,
  notesNewRoute,
  noteDetailRoute,
  linksRoute,
  linksNewRoute,
  mcpRoute,
]);

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
);
