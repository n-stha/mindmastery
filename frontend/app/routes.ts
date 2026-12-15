
import {
  type RouteConfig,
  layout,
  index,
  route,
} from "@react-router/dev/routes";
import {
  IconBrain,
  IconCards,
  IconCategory2,
  IconSettings,
  IconChartBar
} from "@tabler/icons-react";
import path from "path";

export const appRoutes = [
  {
    path: "settings",
    label: "Settings",
    icon: IconSettings,
  },
  {
    path: "stats",
    label: "Stats",
    icon: IconChartBar,
  },
] as const;

export default [
  layout("./components/layout/Layout.tsx", [
    index("./routes/home.tsx"),
    ...appRoutes.map(({ path }) => route(path, `./routes/${path}.tsx`)),
    route("topic/:id", "./routes/topics/pages/TopicPage.tsx"),
  ]),
] satisfies RouteConfig;
