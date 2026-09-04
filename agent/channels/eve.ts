import { localDev, vercelOidc } from "eve/channels/auth";
import { eveChannel } from "eve/channels/eve";
import { sitesAuth } from "../lib/sites-auth";

export default eveChannel({
  auth: [sitesAuth, vercelOidc(), localDev()],
});
