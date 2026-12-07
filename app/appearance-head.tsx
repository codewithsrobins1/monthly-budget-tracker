import { appearanceBootstrap } from "../lib/finance-appearance";
import { themeCss } from "../lib/finance-themes";

export const AppearanceHead = () => <>
  <style id="finance-theme-tokens" dangerouslySetInnerHTML={{ __html: themeCss }} />
  <script id="finance-appearance-bootstrap" dangerouslySetInnerHTML={{ __html: appearanceBootstrap }} />
</>;
