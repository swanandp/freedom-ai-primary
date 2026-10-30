import { hc } from "@frontend/lib/hc";
import { useMutation } from "@tanstack/react-query";

const useCreateDocument = () => {
  return useMutation({
    mutationFn: async () => {
      const res = await hc.v1.document.$post();
      return await res.json();
    },
  });
};

export default useCreateDocument;
