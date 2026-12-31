/* https://github.com/GuinalzID/ServiceProvider · FT-002 · RCF.md · SPDX-License-Identifier: MPL-2.0 */
import { iniciarSessao } from "./sessao.mjs";

export function iniciar(config, armazenamento) {
  return iniciarSessao(config, armazenamento);
}
