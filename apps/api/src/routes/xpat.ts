import { Router, type IRouter } from "express";
import type { Request, Response as ExpressResponse } from "express";

const router: IRouter = Router();

const XPAT_BASE = "https://mobile-xpat.egov.mv/api/v1";
const XPAT_API_KEY = "d110e2a8-5adc-4f7b-90a0-701b4fedf476";
const ID_RE = /^[a-zA-Z0-9_-]+$/;

function xpatHeaders(accept: string): Record<string, string> {
  return { ApiKey: XPAT_API_KEY, Accept: accept };
}

function requireQueryPair(
  req: Request,
  res: ExpressResponse,
): { workPermitNumber: string; passportNumber: string } | null {
  const workPermitNumber = String(req.query.workPermitNumber ?? "").trim();
  const passportNumber = String(req.query.passportNumber ?? "").trim();
  if (!workPermitNumber || !passportNumber) {
    res.status(400).json({ error: "workPermitNumber and passportNumber are required" });
    return null;
  }
  return { workPermitNumber, passportNumber };
}

router.get("/xpat/work-permit", async (req, res): Promise<void> => {
  const params = requireQueryPair(req, res);
  if (!params) return;

  const url =
    `${XPAT_BASE}/WorkPermit?WorkPermitNumber=${encodeURIComponent(params.workPermitNumber)}` +
    `&PassportNumber=${encodeURIComponent(params.passportNumber)}`;

  let upstream: globalThis.Response;
  try {
    upstream = await fetch(url, { headers: xpatHeaders("application/json") });
  } catch (err) {
    req.log.error({ err }, "Xpat API unreachable");
    res.status(502).json({ error: "Xpat API unreachable" });
    return;
  }

  if (!upstream.ok) {
    req.log.warn({ status: upstream.status }, "Xpat API returned non-OK");
    res.status(upstream.status).json({ error: "Xpat API error" });
    return;
  }

  const data: unknown = await upstream.json();
  res.setHeader("Cache-Control", "public, max-age=900");
  res.json(data);
});

router.get("/xpat/photo", async (req, res): Promise<void> => {
  const photoId = String(req.query.photoId ?? "").trim();
  const serviceId = String(req.query.serviceId ?? "").trim();

  if (!photoId || !serviceId || !ID_RE.test(photoId) || !ID_RE.test(serviceId)) {
    res.status(400).json({ error: "photoId and serviceId are required" });
    return;
  }

  const url =
    `${XPAT_BASE}/WorkPermit/GetImage?photoId=${encodeURIComponent(photoId)}` +
    `&serviceId=${encodeURIComponent(serviceId)}`;

  let upstream: globalThis.Response;
  try {
    upstream = await fetch(url, {
      headers: xpatHeaders("image/jpeg,image/*"),
    });
  } catch (err) {
    req.log.error({ err }, "Xpat photo fetch failed");
    res.status(502).end();
    return;
  }

  if (!upstream.ok) {
    res.status(upstream.status).end();
    return;
  }

  res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "image/jpeg");
  res.setHeader("Cache-Control", "public, max-age=3600");
  const buf = Buffer.from(await upstream.arrayBuffer());
  res.send(buf);
});

router.get("/xpat/card", async (req, res): Promise<void> => {
  const params = requireQueryPair(req, res);
  if (!params) return;

  const url =
    `${XPAT_BASE}/WorkPermitCard/GetWorkPermitCard?WorkPermitNumber=${encodeURIComponent(params.workPermitNumber)}` +
    `&PassportNumber=${encodeURIComponent(params.passportNumber)}`;

  let upstream: globalThis.Response;
  try {
    upstream = await fetch(url, {
      headers: xpatHeaders("image/png,image/*"),
    });
  } catch (err) {
    req.log.error({ err }, "Xpat card fetch failed");
    res.status(502).end();
    return;
  }

  if (!upstream.ok) {
    res.status(upstream.status).end();
    return;
  }

  res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "image/png");
  res.setHeader("Cache-Control", "public, max-age=3600");
  const buf = Buffer.from(await upstream.arrayBuffer());
  res.send(buf);
});

export default router;
