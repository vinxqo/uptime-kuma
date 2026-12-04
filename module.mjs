// @ts-check
import { appRoot } from "@prisma/composer";
import kumaServer from "./service.mjs";

export default appRoot("excited-lavender-armadillo", ({ provision }) => {
    provision(kumaServer);
});
