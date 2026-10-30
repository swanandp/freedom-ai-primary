import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";

export const useSystemInstructions = () => {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["system-instructions"],
    queryFn: async () => {
      const response = await hc.v1["system-instructions"].$get();
      if (!response.ok) {
        throw new Error("Failed to fetch system instructions");
      }
      return response.json();
    },
  });

  const saveInstructions = useMutation({
    mutationFn: async (instructions: string) => {
      const response = await hc.v1["system-instructions"].$post({
        json: { instructions },
      });
      if (!response.ok) {
        throw new Error("Failed to save system instructions");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-instructions"] });
    },
  });

  return {
    data: data?.data,
    isLoading,
    saveInstructions: saveInstructions.mutateAsync,
  };
};
