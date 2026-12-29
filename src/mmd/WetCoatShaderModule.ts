import type { ShaderParams } from '../types';

export interface WetCoatTuningFields {
  clearcoat: number;
  glossiness: number;
  specularIntensity: number;
  rimIntensity: number;
  aoStrength: number;
  exposure: number;
  saturation: number;
  contrast: number;
  lightAzimuth: number;
  lightElevation: number;
  keyLightTint: string;
  metallic: number;
}

export const WET_COAT_USER_DEFAULTS: WetCoatTuningFields = {
  clearcoat: 0,
  glossiness: 0.94,
  specularIntensity: 1.35,
  rimIntensity: 0,
  aoStrength: 1.44,
  exposure: 0.52,
  saturation: 2.1,
  contrast: 1.06,
  lightAzimuth: 28,
  lightElevation: 44,
  keyLightTint: '#fff5ea',
  metallic: 0.08,
};

export const WET_COAT_FACTORY_DEFAULTS: WetCoatTuningFields = {
  clearcoat: 0.82,
  glossiness: 0.78,
  specularIntensity: 1,
  rimIntensity: 0.4,
  aoStrength: 0.48,
  exposure: 0.88,
  saturation: 1.12,
  contrast: 1.06,
  lightAzimuth: 28,
  lightElevation: 44,
  keyLightTint: '#fff5ea',
  metallic: 0.08,
};

export const WET_COAT_LIGHTING_DEFAULTS = {
  toneMappingExposure: 0.9,
  envReflectionIntensity: 0.42,
  keyLightIntensity: 3,
  keyLightColor: '#fff6ed',
  rimLightIntensity: 2.45,
  rimLightColor: '#dbeafe',
  fillLightIntensity: 2,
  spotLightIntensity: 8,
  spotLightAngle: 1.2,
  spotLightColor: '#fffbf5',
} as const;

export const WET_COAT_VERTEX_PARS = `
varying vec3 vWetRestPos;
varying vec3 vWetLocalNorm;
`;

export const MMD_SWEAT_PATTERN_HELPERS = `
// Continuous C-infinity 3D Macro Wetness Islands (ZERO floor/fract/cuts, ZERO extra samplers!)
mediump float mmdSweatMacroNoise(vec3 p) {
  float n1 = sin(p.x * 9.5 + sin(p.y * 7.2 + p.z * 8.4)) * 0.5 + 0.5;
  float n2 = cos(p.y * 12.1 - sin(p.x * 8.8 - p.z * 10.3)) * 0.5 + 0.5;
  float n3 = sin((p.x - p.z) * 15.8 + cos(p.y * 13.6)) * 0.5 + 0.5;
  return n1 * 0.48 + n2 * 0.34 + n3 * 0.18;
}
`;

export const WET_COAT_FRAGMENT_PARS = `
uniform mediump vec3 uLightDirView;
uniform mediump float uSaturation;
uniform mediump float uContrast;
uniform mediump float uRimIntensity;
uniform mediump float uSpecularIntensity;
uniform mediump float uWetClearcoat;
uniform mediump float uAoStrength;
uniform mediump float uExposure;
uniform mediump float uMatRole;
uniform mediump float uMatLeatherFlag;
uniform mediump float uMatMapEnabled;
uniform mediump vec4 uMatMapA;
uniform mediump vec4 uMatMapB;
uniform mediump vec4 uMatMapTiles;
uniform mediump vec4 uMatMapC;
uniform mediump vec4 uMatSweatA;
uniform mediump vec4 uMatSweatB;
uniform sampler2D uMatFabricNorm;
uniform sampler2D uMatLeatherNorm;
uniform sampler2D uMatBumpAtlas;
uniform sampler2D uMatSweatDrop;
uniform float uTime;
varying vec2 vMmdUv;
varying vec3 vWetRestPos;
varying vec3 vWetLocalNorm;
${MMD_SWEAT_PATTERN_HELPERS}
`;

export const WET_COAT_PRE_LIGHT_MAPS = `
#include <normal_fragment_maps>
mediump float wcSpecBreak = 1.0;
mediump float wcMatte = 0.0;
mediump float wcMicroBump = 0.5;
mediump float wcIsLeather = 0.0;
mediump float wcIsFabric = 0.0;
mediump float wcIsHair = 0.0;
mediump float wcIsSkin = 0.0;
mediump float wcSweatMask = 0.0;
mediump float wcDewFilm = 0.0;
mediump float wcDropCaustic = 0.0;
mediump float wcMicroGlint = 0.0;
if (uMatMapEnabled > 0.5) {
  mediump float gStr = uMatMapA.x;
  mediump float finish = clamp(uMatMapC.w, 0.0, 1.0);
  mediump float roleM = uMatRole;
  mediump float isSkinM = (roleM > 0.5 && roleM < 2.5) ? 1.0 : 0.0;
  mediump float isFaceM = (roleM > 1.5 && roleM < 2.5) ? 1.0 : 0.0;
  mediump float isHairM = (roleM > 2.5 && roleM < 3.5) ? 1.0 : 0.0;
  mediump float isMetalM = (roleM > 4.5 && roleM < 5.5) ? 1.0 : 0.0;
  mediump float isEyeM = (roleM > 3.5 && roleM < 4.5) ? 1.0 : 0.0;
  mediump float isAccM = (roleM > 5.5) ? 1.0 : 0.0;
  mediump float surfPack = uMatMapC.z;
  mediump float useTri = surfPack > 3.5 ? 1.0 : 0.0;
  mediump float surfMode = surfPack - useTri * 4.0;
  mediump float useLeather = (surfMode > 1.5) ? 1.0 : ((surfMode > 0.5) ? 0.0 : uMatLeatherFlag);
  mediump float isGenericAcc = isAccM * (1.0 - useLeather);
  mediump float triSmooth = clamp(uMatSweatB.z, 0.0, 1.0);
  mediump float distRet = clamp(uMatSweatB.y, 0.0, 1.0);

  // Continuous derivatives computed unconditionally (Mali-G57 / GLES 3.2 safe, ZERO quad-flip distortion!)
  vec3 wcQ0 = dFdx(-vViewPosition);
  vec3 wcQ1 = dFdy(-vViewPosition);
  vec3 wcR0 = dFdx(vWetRestPos);
  vec3 wcR1 = dFdy(vWetRestPos);
  vec2 wcUv0 = dFdx(vMmdUv);
  vec2 wcUv1 = dFdy(vMmdUv);

  if (isEyeM < 0.5 && isMetalM < 0.5 && isGenericAcc < 0.5) {
    // Smooth 3D Triplanar axis weights (crossfades cleanly at 45 deg curves -> NO hard seam or wave distortion!)
    vec3 absLn = max(abs(vWetLocalNorm), vec3(1e-4));
    float triSharp = mix(14.0, 2.4, triSmooth);
    vec3 triW = pow(absLn, vec3(triSharp));
    triW /= max(triW.x + triW.y + triW.z, 1e-4);

    vec2 uvA = vWetRestPos.xy;
    vec2 uvB = vWetRestPos.zy;
    vec2 dA0 = wcR0.xy; vec2 dA1 = wcR1.xy;
    vec2 dB0 = wcR0.zy; vec2 dB1 = wcR1.zy;
    float wA = triW.z; float wB = triW.x;
    if (triW.x >= triW.y && triW.x >= triW.z) {
      uvA = vWetRestPos.zy; dA0 = wcR0.zy; dA1 = wcR1.zy; wA = triW.x;
      if (triW.y >= triW.z) { uvB = vWetRestPos.xz; dB0 = wcR0.xz; dB1 = wcR1.xz; wB = triW.y; }
      else { uvB = vWetRestPos.xy; dB0 = wcR0.xy; dB1 = wcR1.xy; wB = triW.z; }
    } else if (triW.y >= triW.z) {
      uvA = vWetRestPos.xz; dA0 = wcR0.xz; dA1 = wcR1.xz; wA = triW.y;
      if (triW.x >= triW.z) { uvB = vWetRestPos.zy; dB0 = wcR0.zy; dB1 = wcR1.zy; wB = triW.x; }
      else { uvB = vWetRestPos.xy; dB0 = wcR0.xy; dB1 = wcR1.xy; wB = triW.z; }
    } else {
      uvA = vWetRestPos.xy; dA0 = wcR0.xy; dA1 = wcR1.xy; wA = triW.z;
      if (triW.x >= triW.y) { uvB = vWetRestPos.zy; dB0 = wcR0.zy; dB1 = wcR1.zy; wB = triW.x; }
      else { uvB = vWetRestPos.xz; dB0 = wcR0.xz; dB1 = wcR1.xz; wB = triW.y; }
    }
    vec2 baseCoord = useTri > 0.5 ? uvA : vMmdUv;
    vec2 st0 = useTri > 0.5 ? dA0 : wcUv0;
    vec2 st1 = useTri > 0.5 ? dA1 : wcUv1;
    float rawMixB = (useTri > 0.5 && triSmooth > 0.01) ? clamp(wB / max(wA + wB, 1e-4), 0.0, 0.5) : 0.0;
    // Continuous zero-step fade (0.0 at threshold -> 0.5 at exact 45 deg diagonal: ZERO visible seam even at 20x zoom!)
    float mixB = smoothstep(0.08, 0.50, rawMixB) * 0.5;
    float useBlendB = (mixB > 0.004) ? 1.0 : 0.0;

    mediump float bumpC = 0.5;
    mediump vec2 nPerturb = vec2(0.0);
    mediump float appliedStr = 0.0;
    mediump float yFlip = uMatMapC.y;
    mediump float domeRough = 0.44;
    mediump float valleyRough = 0.68;
    mediump float matDeChrome = 0.82;
    mediump float aoDepth = 0.24;
    mediump float isLeatherNow = 0.0;
    mediump float isFabricNow = 0.0;
    // Gentle mip bias only (avoids diagonal moire/herringbone stripes on Mali-G57!)
    mediump float lodBias = -0.14 * distRet;

    if (isSkinM > 0.5) {
      // Zero-cost albedo skin-tone gate: stops sweat droplets & pores on black gloves, grey capes, and red straps inside shared UV atlases!
      mediump vec3 albS = diffuseColor.rgb;
      mediump float albLuma = dot(albS, vec3(0.2126, 0.7152, 0.0722));
      mediump float notBlack = smoothstep(0.055, 0.145, albLuma);
      mediump float warmRB = smoothstep(0.015, 0.068, albS.r - albS.b);
      mediump float notCrimson = smoothstep(0.18, 0.36, albS.g / max(albS.r, 0.001));
      mediump float skinPx = notBlack * warmRB * notCrimson * step(albS.b * 0.96, albS.r);

      if (skinPx > 0.02) {
        wcIsSkin = 1.0;
        domeRough = 0.46;
        valleyRough = 0.62;
        matDeChrome = 0.92;
        aoDepth = 0.09;
        wcMatte = finish * 0.46;
        mediump float faceMulS = isFaceM > 0.5 ? uMatMapC.x : 1.0;
        mediump float sStr = uMatMapB.x * gStr * faceMulS * skinPx;
        mediump float swAmt = clamp(uMatSweatA.x, 0.0, 1.8) * (isFaceM > 0.5 ? clamp(uMatSweatB.x, 0.0, 1.0) : 1.0) * skinPx;
        mediump float dewAmt = clamp(uMatSweatA.y, 0.0, 1.0) * (isFaceM > 0.5 ? mix(0.32, 1.0, clamp(uMatSweatB.x, 0.0, 1.0)) : 1.0) * skinPx;
        mediump float patAmt = clamp(uMatSweatB.w, 0.0, 1.0);
        // Smooth C-infinity 3D Macro Wetness Islands:
        // Dry/shiny skin with pores everywhere; plump round sweat beads ONLY inside natural wet zones!
        mediump float macroN = mmdSweatMacroNoise(vWetRestPos);
        mediump float wetIsland = smoothstep(0.32, 0.72, macroN);
        mediump float topPool = 0.65 + 0.35 * clamp(vWetLocalNorm.y * 0.5 + 0.5, 0.0, 1.0);
        mediump float dewMask = mix(1.0, 0.38 + 0.92 * wetIsland * topPool, patAmt);
        wcDewFilm = clamp(dewAmt * dewMask, 0.0, 1.0);

        // Layer 1: Velvety organic skin micro-pores (continuous triplanar crossfade -> zero seams at 20x zoom!)
        if (sStr > 0.005) {
          vec2 pUv = baseCoord * uMatMapTiles.w;
          mediump float h0 = texture2D(uMatBumpAtlas, pUv, 0.0).a;
          mediump float hx = texture2D(uMatBumpAtlas, pUv + vec2(0.0032, 0.0), 0.0).a;
          mediump float hy = texture2D(uMatBumpAtlas, pUv + vec2(0.0, 0.0032), 0.0).a;
          mediump vec2 poreGrad = vec2((h0 - hx), (h0 - hy) * yFlip);
          if (useBlendB > 0.5) {
            vec2 pUvB = uvB * uMatMapTiles.w;
            mediump float hB = texture2D(uMatBumpAtlas, pUvB, 0.0).a;
            h0 = mix(h0, hB, mixB);
            poreGrad *= (1.0 - mixB * 0.55);
          }
          bumpC = h0;
          nPerturb = poreGrad * (sStr * 0.90);
          appliedStr = sStr;
        }

        // Layer 2: Crisp round seamless Sweat Beads ONLY inside smooth macro wet islands (NO stretched bars, NO cut-offs!)
        if (swAmt > 0.01) {
          mediump float beadZone = mix(1.0, smoothstep(0.28, 0.76, wetIsland) * topPool, patAmt);
          if (beadZone > 0.02) {
            float flowSpd = clamp(uMatSweatA.w, 0.0, 1.5);
            vec2 domainWarp = vec2((macroN - 0.5) * 0.14, (sin(vWetRestPos.x * 11.0 + vWetRestPos.z * 9.0)) * 0.06) * patAmt;
            vec2 flowOff = vec2(0.0, uTime * flowSpd * 0.020);
            vec2 swUv = baseCoord * uMatSweatA.z + domainWarp + flowOff;
            mediump float sw0 = texture2D(uMatSweatDrop, swUv, 0.0).r;
            mediump float swx = texture2D(uMatSweatDrop, swUv + vec2(0.0028, 0.0), 0.0).r;
            mediump float swy = texture2D(uMatSweatDrop, swUv + vec2(0.0, 0.0028), 0.0).r;
            mediump vec2 swGradRaw = vec2(sw0 - swx, (sw0 - swy) * yFlip);
            mediump float swBottom = clamp((swy - sw0) * 8.5, 0.0, 1.0);
            if (useBlendB > 0.5) {
              vec2 swUvB = uvB * uMatSweatA.z + domainWarp + flowOff;
              sw0 = mix(sw0, texture2D(uMatSweatDrop, swUvB, 0.0).r, mixB);
              swGradRaw *= (1.0 - mixB * 0.60);
            }
            mediump float effSwAmt = clamp(swAmt * beadZone, 0.0, 1.0);
            // Delicate, refined clear water beads (no oversized wax blisters)
            mediump float swMask = smoothstep(mix(0.08, 0.19, 1.0 - beadZone), 0.34, sw0) * effSwAmt;
            wcSweatMask = swMask;
            mediump vec2 swGrad = swGradRaw * (effSwAmt * 3.15);
            // Smooth water dome flattens pores underneath just like clear refracted lens optics
            nPerturb = mix(nPerturb, vec2(0.0), swMask * 0.90) + swGrad * (0.18 + 0.82 * swMask);
            wcDropCaustic = swMask * swBottom;
            appliedStr = max(appliedStr, swMask * 0.56);
          }
        }
      }
    } else if (isHairM > 0.5) {
      wcIsHair = 1.0;
      domeRough = 0.22;
      valleyRough = 0.44;
      matDeChrome = 0.72;
      aoDepth = 0.16;
      wcMatte = finish * 0.28;
      mediump float hStr = uMatMapA.w * gStr;
      if (hStr > 0.005) {
        vec2 hUv = vec2(vMmdUv.x * uMatMapTiles.z, vMmdUv.y * 0.5);
        st0 = vec2(wcUv0.x * uMatMapTiles.z, wcUv0.y * 0.5);
        st1 = vec2(wcUv1.x * uMatMapTiles.z, wcUv1.y * 0.5);
        mediump float h0 = texture2D(uMatBumpAtlas, hUv, 0.0).b;
        mediump float hx = texture2D(uMatBumpAtlas, hUv + vec2(0.0035, 0.0), 0.0).b;
        bumpC = h0;
        nPerturb = vec2((h0 - hx) * (hStr * 4.2), 0.0);
        appliedStr = hStr;
      }
    } else if (useLeather > 0.5) {
      isLeatherNow = 1.0;
      domeRough = 0.20;
      valleyRough = 0.74;
      matDeChrome = 0.74;
      aoDepth = 0.34;
      wcMatte = finish * 0.18;
      mediump float lStr = uMatMapA.z * gStr;
      if (lStr > 0.005) {
        vec2 lUv = baseCoord * uMatMapTiles.y;
        mediump vec3 nMap = texture2D(uMatLeatherNorm, lUv, lodBias).xyz * 2.0 - 1.0;
        mediump float b0 = texture2D(uMatBumpAtlas, lUv, lodBias).g;
        if (useBlendB > 0.5) {
          vec2 lUvB = uvB * uMatMapTiles.y;
          mediump vec3 nMapB = texture2D(uMatLeatherNorm, lUvB, lodBias).xyz * 2.0 - 1.0;
          mediump float bB = texture2D(uMatBumpAtlas, lUvB, lodBias).g;
          nMap = mix(nMap, nMapB, mixB);
          b0 = mix(b0, bB, mixB);
        }
        bumpC = b0;
        nPerturb = vec2(nMap.x, nMap.y * yFlip) * (lStr * (1.75 + distRet * 0.25));
        appliedStr = lStr;
      }
    } else {
      isFabricNow = 1.0;
      domeRough = 0.54;
      valleyRough = 0.88;
      matDeChrome = 0.88;
      aoDepth = 0.22;
      wcMatte = finish * 0.44;
      mediump float fStr = uMatMapA.y * gStr;
      mediump float fBump = uMatMapB.y * gStr;
      if (fStr > 0.005 || fBump > 0.005) {
        vec2 fUv = baseCoord * uMatMapTiles.x;
        mediump vec3 nMap = texture2D(uMatFabricNorm, fUv, lodBias).xyz * 2.0 - 1.0;
        mediump float b0 = texture2D(uMatBumpAtlas, fUv, lodBias).r;
        if (useBlendB > 0.5) {
          vec2 fUvB = uvB * uMatMapTiles.x;
          mediump vec3 nMapB = texture2D(uMatFabricNorm, fUvB, lodBias).xyz * 2.0 - 1.0;
          mediump float bB = texture2D(uMatBumpAtlas, fUvB, lodBias).r;
          nMap = mix(nMap, nMapB, mixB);
          b0 = mix(b0, bB, mixB);
        }
        bumpC = b0;
        nPerturb = vec2(nMap.x, nMap.y * yFlip) * ((fStr * 0.92 + fBump * 0.34) * (1.0 + distRet * 0.22));
        appliedStr = max(fStr, fBump);
      }
    }

    wcMicroBump = bumpC;
    wcIsLeather = isLeatherNow;
    wcIsFabric = isFabricNow;

    if (finish > 0.005 || wcSweatMask > 0.005 || wcDewFilm > 0.005) {
      mediump float hFac = clamp(mix(0.5, bumpC, clamp(uMatMapB.z, 0.0, 1.0)), 0.0, 1.0);
      mediump float pbrRough = mix(valleyRough, domeRough, hFac);
      if (isSkinM > 0.5) {
        pbrRough = mix(pbrRough, 0.22, wcDewFilm * 0.55);
        pbrRough = mix(pbrRough, 0.045, wcSweatMask);
      }
      metalnessFactor *= (1.0 - finish * matDeChrome);
      roughnessFactor = clamp(mix(roughnessFactor, pbrRough, max(finish, wcSweatMask)), 0.045, 0.94);
    }

    if (appliedStr > 0.005) {
      vec3 baseN = normal;
      vec3 q1perp = cross(wcQ1, baseN);
      vec3 q0perp = cross(baseN, wcQ0);
      vec3 T = q1perp * st0.x + q0perp * st1.x;
      vec3 B = q1perp * st0.y + q0perp * st1.y;
      float det = max(dot(T, T), dot(B, B));
      if (det > 1e-8) {
        float scaleT = min(inversesqrt(det), 18.0);
        vec3 nCand = baseN + (T * nPerturb.x + B * nPerturb.y) * (scaleT * 0.48);
        float nLenSq = dot(nCand, nCand);
        normal = nLenSq > 1e-6 ? nCand * inversesqrt(nLenSq) : baseN;
      } else {
        mediump vec3 rAx = abs(baseN.y) < 0.94 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
        mediump vec3 tCross = cross(rAx, baseN);
        mediump float tLenSq = dot(tCross, tCross);
        mediump vec3 tVec = tLenSq > 1e-6 ? tCross * inversesqrt(tLenSq) : vec3(1.0, 0.0, 0.0);
        mediump vec3 bVec = cross(baseN, tVec);
        vec3 nCand = baseN + tVec * nPerturb.x + bVec * nPerturb.y;
        float nLenSq = dot(nCand, nCand);
        normal = nLenSq > 1e-6 ? nCand * inversesqrt(nLenSq) : baseN;
      }

      mediump float bumpOff = (bumpC - 0.5);
      mediump float glintGain = isLeatherNow > 0.5 ? 1.45 : (isFabricNow > 0.5 ? 0.78 : (isSkinM > 0.5 ? 0.85 : 0.65));
      wcMicroGlint = clamp((dot(normal, uLightDirView) - dot(baseN, uLightDirView)) * glintGain, -0.22, 0.58);
      if (aoDepth > 0.001) {
        mediump float cavMul = mix(1.0 - aoDepth * min(0.65, appliedStr * 0.42), 1.0 + aoDepth * 0.14, bumpC);
        if (isSkinM > 0.5) {
          // Clear water droplets stay translucent bright — never muddy brown blisters!
          mediump float wetDark = 1.0 - wcSweatMask * 0.025 - wcDewFilm * 0.02;
          mediump float skinCav = mix(clamp(cavMul, 0.90, 1.05), 1.0, wcSweatMask * 0.80);
          diffuseColor.rgb *= mix(vec3(1.0, 0.96, 0.94), vec3(1.0), clamp(bumpC * 1.15, 0.0, 1.0)) * skinCav * wetDark;
        } else {
          diffuseColor.rgb *= clamp(cavMul, 0.68, 1.14);
        }
      }
      wcSpecBreak = clamp(1.0 + bumpOff * uMatMapB.w * 1.35, 0.38, 1.72);
    }
  }
}
`;

// Exact Wet Coat post-PBR injection immediately after #include <opaque_fragment>
export const WET_COAT_FRAGMENT_POST = `
#include <opaque_fragment>
if (uMaskOutputMode > 0.5) {
  if (diffuseColor.a < 0.08) discard;
  gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0);
  return;
}
{
  mediump vec3 wcCol = gl_FragColor.rgb;
  mediump vec3 nView = normal;
  float vLenSq = dot(vViewPosition, vViewPosition);
  vec3 vDirHigh = vLenSq > 1e-8 ? vViewPosition * inversesqrt(vLenSq) : vec3(0.0, 0.0, 1.0);
  mediump vec3 vDir = vDirHigh;
  mediump vec3 lDir = uLightDirView;
  mediump float ndotv = clamp(dot(nView, vDir), 0.0, 1.0);

  // Micro-cavity AO darkening in folds & underside normals
  if (uAoStrength > 0.001) {
    mediump float cavity = clamp(0.5 + 0.5 * nView.y, 0.0, 1.0);
    wcCol *= mix(1.0, mix(0.58, 1.02, cavity), clamp(uAoStrength, 0.0, 1.5) * 0.52);
  }

  // Real physical material micro-relief response (pebbled leather, woven twill, silky hair strands & organic skin grain)
  if (wcIsLeather > 0.5 || wcIsFabric > 0.5 || wcIsHair > 0.5 || wcIsSkin > 0.5) {
    mediump vec3 rawHMicro = lDir + vDir;
    mediump float hmSq = dot(rawHMicro, rawHMicro);
    mediump vec3 hMicro = hmSq > 1e-6 ? rawHMicro * inversesqrt(hmSq) : vDir;
    if (wcIsLeather > 0.5) {
      mediump float pebbleGloss = pow(max(0.001, dot(nView, hMicro)), mix(22.0, 64.0, wcMicroBump));
      mediump float pebbleMask = smoothstep(0.32, 0.80, wcMicroBump);
      wcCol += mix(wcCol * 0.8 + vec3(0.14), vec3(0.92, 0.95, 1.0), 0.60) * (pebbleGloss * 0.36 * pebbleMask + max(0.0, wcMicroGlint) * 0.12) * wcSpecBreak;
      wcCol *= clamp(1.0 + wcMicroGlint * 0.28, 0.78, 1.26);
    } else if (wcIsFabric > 0.5) {
      mediump float charlieF = pow(max(0.001, 1.0 - ndotv), 3.0) * smoothstep(0.22, 0.84, wcMicroBump);
      wcCol += mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.98), 0.28) * charlieF * 0.14 * wcSpecBreak;
      wcCol *= clamp(1.0 + wcMicroGlint * 0.24, 0.82, 1.20);
    } else if (wcIsHair > 0.5) {
      mediump float ribbonMask = smoothstep(0.30, 0.82, wcMicroBump);
      mediump float silkGloss = pow(max(0.001, dot(nView, hMicro)), 28.0) * ribbonMask;
      wcCol += mix(diffuseColor.rgb, vec3(0.96, 0.97, 1.0), 0.55) * silkGloss * 0.24;
      wcCol *= clamp(1.0 + wcMicroGlint * 0.20, 0.86, 1.18);
    } else {
      // Photorealistic 3D Clear Mirror-Glass Water Beads + Dewy Film + Pores (0 extra texture reads!)
      wcCol *= clamp(1.0 + wcMicroGlint * 0.20, 0.90, 1.14);
      if (wcDewFilm > 0.005 || wcSweatMask > 0.005) {
        mediump float fresSkin = pow(max(0.001, 1.0 - ndotv), 3.4);
        mediump float dewSpec = pow(max(0.001, dot(nView, hMicro)), mix(20.0, 62.0, wcDewFilm));
        wcCol += vec3(0.95, 0.98, 1.0) * (dewSpec * 0.15 + fresSkin * 0.10) * wcDewFilm;
        if (wcSweatMask > 0.005) {
          // Curved glass dome mirror reflection (studio sky gradient + softbox key panel, zero texture lookups)
          mediump vec3 rDrop = reflect(-vDir, nView);
          mediump float skyG = smoothstep(-0.35, 0.65, rDrop.y);
          mediump vec3 mirrorSky = mix(vec3(0.24, 0.22, 0.28), vec3(0.94, 0.97, 1.0), skyG);
          mediump float keyCard = smoothstep(0.55, 0.92, dot(rDrop, lDir));
          mediump vec3 dropMirror = mirrorSky * 0.55 + vec3(1.0, 0.99, 0.97) * (keyCard * 0.95);
          // Crisp edge Fresnel + razor pinpoint highlight + glowing refracted bottom caustic
          mediump float dropRim = smoothstep(0.02, 0.55, 1.0 - ndotv) * 0.42;
          mediump float dropPin = pow(max(0.001, dot(nView, hMicro)), 190.0);
          // Bright clear caustic crescent where light refracts through the water dome onto skin
          mediump vec3 causticCol = mix(diffuseColor.rgb * 1.45, vec3(1.0, 0.98, 0.95), 0.52);
          mediump float glassAmt = clamp(wcSweatMask * (0.28 + dropRim * 0.75), 0.0, 0.62);
          wcCol = mix(wcCol, wcCol * 0.88 + dropMirror, glassAmt * 0.48);
          wcCol += vec3(1.0, 1.0, 1.0) * (dropPin * 0.92 + fresSkin * 0.26) * wcSweatMask;
          wcCol += causticCol * (wcDropCaustic * 0.34 * wcSweatMask);
        }
      }
    }
  }

  // Wet Clearcoat (tight glossy specular + grazing satin Fresnel modulated cleanly by surface micro-detail!)
  if (uWetClearcoat > 0.001) {
    mediump float specGain = clamp(uSpecularIntensity, 0.0, 2.5) * wcSpecBreak;
    mediump float coatDamp = mix(1.0, 0.36, wcMatte) * (wcIsSkin > 0.5 ? 0.62 : 1.0);
    mediump vec3 rawHVec = lDir + vDir;
    mediump float hvSq = dot(rawHVec, rawHVec);
    mediump vec3 hVec = hvSq > 1e-6 ? rawHVec * inversesqrt(hvSq) : vDir;
    mediump float coatExp = mix(32.0, 128.0, clamp(uWetClearcoat * 0.65, 0.0, 1.0));
    mediump float coatSpec = pow(max(0.001, dot(nView, hVec)), coatExp);
    mediump float fresnel = pow(max(0.001, 1.0 - ndotv), 3.6);
    wcCol += vec3(0.90, 0.95, 1.0) * (coatSpec * 0.34 * specGain + fresnel * 0.12) * uWetClearcoat * coatDamp;
  }

  // Subtle Rim Kicker (separates silhouette cleanly without bleaching the model white)
  if (uRimIntensity > 0.001) {
    mediump float invNdv = max(0.0, 1.0 - ndotv);
    mediump float rimTerm = invNdv * invNdv * sqrt(invNdv) * uRimIntensity;
    wcCol += mix(wcCol, vec3(0.90, 0.94, 1.0), 0.28) * rimTerm * 0.22;
  }

  wcCol *= clamp(uExposure, 0.45, 1.85);

  // Contrast & Saturation Grade (pivot around linear mid-gray 0.18 so shadows stay rich)
  mediump float lumaOut = dot(wcCol, vec3(0.2126, 0.7152, 0.0722));
  wcCol = mix(vec3(lumaOut), wcCol, clamp(uSaturation, 0.0, 2.5));
  wcCol = (wcCol - 0.18) * clamp(uContrast, 0.5, 2.0) + 0.18;
  gl_FragColor.rgb = max(wcCol, vec3(0.0));
}
`;

export function buildWetCoatDefaultShaderParams(
  baseDefaults: ShaderParams,
  preset: 'user' | 'factory' = 'user'
): ShaderParams {
  const src = preset === 'factory' ? WET_COAT_FACTORY_DEFAULTS : WET_COAT_USER_DEFAULTS;
  return {
    ...baseDefaults,
    clearcoat: src.clearcoat,
    glossiness: src.glossiness,
    specularIntensity: src.specularIntensity,
    rimIntensity: src.rimIntensity,
    aoStrength: src.aoStrength,
    exposure: src.exposure,
    saturation: src.saturation,
    contrast: src.contrast,
    lightAzimuth: src.lightAzimuth,
    lightElevation: src.lightElevation,
    keyLightTint: src.keyLightTint,
    metallic: src.metallic,
    outlineEnabled: false,
  };
}
