import { fictionalRelease } from "../sc3/fictional-release";

const variant = location.hash;

export const release = variant === "#unavailable" ? null : {
  ...fictionalRelease,
  advice: {
    ...fictionalRelease.advice,
    blocks: fictionalRelease.advice.blocks.map((block) => {
      if (variant === "#expired") return { ...block, expiresOn: "2020-01-02" };
      if (variant === "#withdrawn") return { ...block, status: "withdrawn" };
      return block;
    }),
  },
};
