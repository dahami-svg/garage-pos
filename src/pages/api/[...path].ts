import type { NextApiRequest, NextApiResponse } from "next";
import app from "../../server/app";

// Express owns parsing, cookies, and routing for the existing API.
export const config = {
  api: {
    bodyParser: false,
    externalResolver: true,
    responseLimit: false,
  },
};

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  return app(req as any, res as any);
}
