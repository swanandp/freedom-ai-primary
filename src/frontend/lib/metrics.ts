import { InferRequestType } from "hono";
import { hc } from "./hc";

const $post = hc.v1.metrics.track.$post;
type ReqType = InferRequestType<typeof $post>["json"];

export const recordMetrics = (json: ReqType) => {
  hc.v1.metrics.track.$post({
    json,
  });
};
