import React from "react";
import { adultTag } from "../../lib/household/adult-tag";

/** Says whose page a sign-out or deletion form is on, so the server never ends another adult's sign-in or account (R73 J01-2). */
export const AdultField = ({ id }: { id: string }) => <input type="hidden" name="owner" value={adultTag(id)} />;
