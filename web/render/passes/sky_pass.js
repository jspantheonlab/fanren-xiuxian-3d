// RenderGraph Pass 1: Linear HDR Physical Sky Panorama, Sun Disc, Blood Moon & Ink Mountains

import { createProgram } from "../gl_context.js";
import { FULLSCREEN_VS } from "../shaders/common.js";
import { SKY_FS } from "../shaders/sky_shader.js";

export class SkyPass {
  constructor(gl) {
    this.gl = gl;
    this.prog = createProgram(gl, FULLSCREEN_VS, SKY_FS);
    this.u = {
      invVp: gl.getUniformLocation(this.prog, "uInvViewProj"),
      camPos: gl.getUniformLocation(this.prog, "uCamPos"),
      sunDir: gl.getUniformLocation(this.prog, "uSunDir"),
      sunColor: gl.getUniformLocation(this.prog, "uSunColor"),
      skyZenith: gl.getUniformLocation(this.prog, "uSkyZenith"),
      skyHorizon: gl.getUniformLocation(this.prog, "uSkyHorizon"),
      fogColor: gl.getUniformLocation(this.prog, "uFogColor"),
      time: gl.getUniformLocation(this.prog, "uTime"),
      trib: gl.getUniformLocation(this.prog, "uTribulation"),
      bloodMoon: gl.getUniformLocation(this.prog, "uBloodMoon"),
      realm: gl.getUniformLocation(this.prog, "uRealm"),
      dayPhase: gl.getUniformLocation(this.prog, "uDayPhase"),
      rain: gl.getUniformLocation(this.prog, "uRain"),
      zone: gl.getUniformLocation(this.prog, "uZone"),
      hasSkies: gl.getUniformLocation(this.prog, "uHasSkies"),
      skyDawn: gl.getUniformLocation(this.prog, "uSkyDawn"),
      skyNoon: gl.getUniformLocation(this.prog, "uSkyNoon"),
      skyDusk: gl.getUniformLocation(this.prog, "uSkyDusk"),
      skyNight: gl.getUniformLocation(this.prog, "uSkyNight"),
    };
  }

  execute(ctx) {
    const { gl, header, invVp, charState, studioTex, hasStudioSkies, fsVao } = ctx;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.u.invVp, false, invVp);
    gl.uniform3f(this.u.camPos, header[32], header[33], header[34]);
    gl.uniform3f(this.u.sunDir, header[35], header[36], header[37]);
    gl.uniform3f(this.u.sunColor, header[38], header[39], header[40]);
    gl.uniform3f(this.u.skyZenith, header[41], header[42], header[43]);
    gl.uniform3f(this.u.skyHorizon, header[44], header[45], header[46]);
    gl.uniform3f(this.u.fogColor, header[47], header[48], header[49]);
    gl.uniform1f(this.u.time, header[51]);
    gl.uniform1f(this.u.trib, header[52]);
    gl.uniform1f(this.u.bloodMoon, header[53]);
    gl.uniform1f(this.u.realm, header[62]);
    gl.uniform1f(this.u.dayPhase, charState?.dayPhase ?? 0.58);
    gl.uniform1f(this.u.rain, charState?.rain ?? 0.0);
    gl.uniform1f(this.u.zone, charState?.zone ?? 0.0);
    gl.uniform1f(this.u.hasSkies, hasStudioSkies ? 1.0 : 0.0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, studioTex.skyDawn);  gl.uniform1i(this.u.skyDawn, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, studioTex.skyNoon);  gl.uniform1i(this.u.skyNoon, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, studioTex.skyDusk);  gl.uniform1i(this.u.skyDusk, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, studioTex.skyNight); gl.uniform1i(this.u.skyNight, 3);
    gl.bindVertexArray(fsVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
