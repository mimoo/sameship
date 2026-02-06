import { AccessToken } from "livekit-server-sdk";

export const GET = async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const identity = searchParams.get("identity");
  const name = searchParams.get("name");

  if (!(identity && name)) {
    return Response.json(
      { error: "missing_identity_or_name" },
      { status: 400 }
    );
  }

  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.LIVEKIT_URL;
  const room = process.env.LIVEKIT_ROOM ?? "sameship";

  if (!(apiKey && apiSecret && url)) {
    return Response.json({ error: "missing_livekit_env" }, { status: 500 });
  }

  const token = new AccessToken(apiKey, apiSecret, { identity, name });
  token.addGrant({ roomJoin: true, room });

  return Response.json({ token: await token.toJwt(), url, room });
};
