/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const le = globalThis, Ue = le.ShadowRoot && (le.ShadyCSS === void 0 || le.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, De = Symbol(), Be = /* @__PURE__ */ new WeakMap();
let ft = class {
  constructor(e, t, i) {
    if (this._$cssResult$ = !0, i !== De) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (Ue && e === void 0) {
      const i = t !== void 0 && t.length === 1;
      i && (e = Be.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), i && Be.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const Pt = (r) => new ft(typeof r == "string" ? r : r + "", void 0, De), x = (r, ...e) => {
  const t = r.length === 1 ? r[0] : e.reduce((i, s, n) => i + ((a) => {
    if (a._$cssResult$ === !0) return a.cssText;
    if (typeof a == "number") return a;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + a + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(s) + r[n + 1], r[0]);
  return new ft(t, r, De);
}, Ut = (r, e) => {
  if (Ue) r.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const i = document.createElement("style"), s = le.litNonce;
    s !== void 0 && i.setAttribute("nonce", s), i.textContent = t.cssText, r.appendChild(i);
  }
}, qe = Ue ? (r) => r : (r) => r instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const i of e.cssRules) t += i.cssText;
  return Pt(t);
})(r) : r;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: Dt, defineProperty: Rt, getOwnPropertyDescriptor: It, getOwnPropertyNames: Nt, getOwnPropertySymbols: zt, getPrototypeOf: Ft } = Object, pe = globalThis, Ye = pe.trustedTypes, Ht = Ye ? Ye.emptyScript : "", Vt = pe.reactiveElementPolyfillSupport, X = (r, e) => r, ce = { toAttribute(r, e) {
  switch (e) {
    case Boolean:
      r = r ? Ht : null;
      break;
    case Object:
    case Array:
      r = r == null ? r : JSON.stringify(r);
  }
  return r;
}, fromAttribute(r, e) {
  let t = r;
  switch (e) {
    case Boolean:
      t = r !== null;
      break;
    case Number:
      t = r === null ? null : Number(r);
      break;
    case Object:
    case Array:
      try {
        t = JSON.parse(r);
      } catch {
        t = null;
      }
  }
  return t;
} }, Re = (r, e) => !Dt(r, e), Ke = { attribute: !0, type: String, converter: ce, reflect: !1, useDefault: !1, hasChanged: Re };
Symbol.metadata ??= Symbol("metadata"), pe.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let V = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = Ke) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const i = Symbol(), s = this.getPropertyDescriptor(e, i, t);
      s !== void 0 && Rt(this.prototype, e, s);
    }
  }
  static getPropertyDescriptor(e, t, i) {
    const { get: s, set: n } = It(this.prototype, e) ?? { get() {
      return this[t];
    }, set(a) {
      this[t] = a;
    } };
    return { get: s, set(a) {
      const c = s?.call(this);
      n?.call(this, a), this.requestUpdate(e, c, i);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(e) {
    return this.elementProperties.get(e) ?? Ke;
  }
  static _$Ei() {
    if (this.hasOwnProperty(X("elementProperties"))) return;
    const e = Ft(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(X("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(X("properties"))) {
      const t = this.properties, i = [...Nt(t), ...zt(t)];
      for (const s of i) this.createProperty(s, t[s]);
    }
    const e = this[Symbol.metadata];
    if (e !== null) {
      const t = litPropertyMetadata.get(e);
      if (t !== void 0) for (const [i, s] of t) this.elementProperties.set(i, s);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t, i] of this.elementProperties) {
      const s = this._$Eu(t, i);
      s !== void 0 && this._$Eh.set(s, t);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(e) {
    const t = [];
    if (Array.isArray(e)) {
      const i = new Set(e.flat(1 / 0).reverse());
      for (const s of i) t.unshift(qe(s));
    } else e !== void 0 && t.push(qe(e));
    return t;
  }
  static _$Eu(e, t) {
    const i = t.attribute;
    return i === !1 ? void 0 : typeof i == "string" ? i : typeof e == "string" ? e.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
  }
  addController(e) {
    (this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
  }
  removeController(e) {
    this._$EO?.delete(e);
  }
  _$E_() {
    const e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
    for (const i of t.keys()) this.hasOwnProperty(i) && (e.set(i, this[i]), delete this[i]);
    e.size > 0 && (this._$Ep = e);
  }
  createRenderRoot() {
    const e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return Ut(e, this.constructor.elementStyles), e;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
  }
  enableUpdating(e) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((e) => e.hostDisconnected?.());
  }
  attributeChangedCallback(e, t, i) {
    this._$AK(e, i);
  }
  _$ET(e, t) {
    const i = this.constructor.elementProperties.get(e), s = this.constructor._$Eu(e, i);
    if (s !== void 0 && i.reflect === !0) {
      const n = (i.converter?.toAttribute !== void 0 ? i.converter : ce).toAttribute(t, i.type);
      this._$Em = e, n == null ? this.removeAttribute(s) : this.setAttribute(s, n), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const i = this.constructor, s = i._$Eh.get(e);
    if (s !== void 0 && this._$Em !== s) {
      const n = i.getPropertyOptions(s), a = typeof n.converter == "function" ? { fromAttribute: n.converter } : n.converter?.fromAttribute !== void 0 ? n.converter : ce;
      this._$Em = s;
      const c = a.fromAttribute(t, n.type);
      this[s] = c ?? this._$Ej?.get(s) ?? c, this._$Em = null;
    }
  }
  requestUpdate(e, t, i, s = !1, n) {
    if (e !== void 0) {
      const a = this.constructor;
      if (s === !1 && (n = this[e]), i ??= a.getPropertyOptions(e), !((i.hasChanged ?? Re)(n, t) || i.useDefault && i.reflect && n === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, i)))) return;
      this.C(e, t, i);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(e, t, { useDefault: i, reflect: s, wrapped: n }, a) {
    i && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), n !== !0 || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || i || (t = void 0), this._$AL.set(e, t)), s === !0 && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (t) {
      Promise.reject(t);
    }
    const e = this.scheduleUpdate();
    return e != null && await e, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
        for (const [s, n] of this._$Ep) this[s] = n;
        this._$Ep = void 0;
      }
      const i = this.constructor.elementProperties;
      if (i.size > 0) for (const [s, n] of i) {
        const { wrapped: a } = n, c = this[s];
        a !== !0 || this._$AL.has(s) || c === void 0 || this.C(s, void 0, n, c);
      }
    }
    let e = !1;
    const t = this._$AL;
    try {
      e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((i) => i.hostUpdate?.()), this.update(t)) : this._$EM();
    } catch (i) {
      throw e = !1, this._$EM(), i;
    }
    e && this._$AE(t);
  }
  willUpdate(e) {
  }
  _$AE(e) {
    this._$EO?.forEach((t) => t.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(e) {
    return !0;
  }
  update(e) {
    this._$Eq &&= this._$Eq.forEach((t) => this._$ET(t, this[t])), this._$EM();
  }
  updated(e) {
  }
  firstUpdated(e) {
  }
};
V.elementStyles = [], V.shadowRootOptions = { mode: "open" }, V[X("elementProperties")] = /* @__PURE__ */ new Map(), V[X("finalized")] = /* @__PURE__ */ new Map(), Vt?.({ ReactiveElement: V }), (pe.reactiveElementVersions ??= []).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Ie = globalThis, Ze = (r) => r, de = Ie.trustedTypes, Ge = de ? de.createPolicy("lit-html", { createHTML: (r) => r }) : void 0, gt = "$lit$", T = `lit$${Math.random().toFixed(9).slice(2)}$`, mt = "?" + T, Lt = `<${mt}>`, N = document, Q = () => N.createComment(""), ee = (r) => r === null || typeof r != "object" && typeof r != "function", Ne = Array.isArray, jt = (r) => Ne(r) || typeof r?.[Symbol.iterator] == "function", ye = `[ 	
\f\r]`, K = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Xe = /-->/g, Je = />/g, D = RegExp(`>|${ye}(?:([^\\s"'>=/]+)(${ye}*=${ye}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Qe = /'/g, et = /"/g, vt = /^(?:script|style|textarea|title)$/i, Wt = (r) => (e, ...t) => ({ _$litType$: r, strings: e, values: t }), o = Wt(1), z = Symbol.for("lit-noChange"), d = Symbol.for("lit-nothing"), tt = /* @__PURE__ */ new WeakMap(), R = N.createTreeWalker(N, 129);
function $t(r, e) {
  if (!Ne(r) || !r.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Ge !== void 0 ? Ge.createHTML(e) : e;
}
const Bt = (r, e) => {
  const t = r.length - 1, i = [];
  let s, n = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", a = K;
  for (let c = 0; c < t; c++) {
    const l = r[c];
    let h, p, u = -1, $ = 0;
    for (; $ < l.length && (a.lastIndex = $, p = a.exec(l), p !== null); ) $ = a.lastIndex, a === K ? p[1] === "!--" ? a = Xe : p[1] !== void 0 ? a = Je : p[2] !== void 0 ? (vt.test(p[2]) && (s = RegExp("</" + p[2], "g")), a = D) : p[3] !== void 0 && (a = D) : a === D ? p[0] === ">" ? (a = s ?? K, u = -1) : p[1] === void 0 ? u = -2 : (u = a.lastIndex - p[2].length, h = p[1], a = p[3] === void 0 ? D : p[3] === '"' ? et : Qe) : a === et || a === Qe ? a = D : a === Xe || a === Je ? a = K : (a = D, s = void 0);
    const S = a === D && r[c + 1].startsWith("/>") ? " " : "";
    n += a === K ? l + Lt : u >= 0 ? (i.push(h), l.slice(0, u) + gt + l.slice(u) + T + S) : l + T + (u === -2 ? c : S);
  }
  return [$t(r, n + (r[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), i];
};
class te {
  constructor({ strings: e, _$litType$: t }, i) {
    let s;
    this.parts = [];
    let n = 0, a = 0;
    const c = e.length - 1, l = this.parts, [h, p] = Bt(e, t);
    if (this.el = te.createElement(h, i), R.currentNode = this.el.content, t === 2 || t === 3) {
      const u = this.el.content.firstChild;
      u.replaceWith(...u.childNodes);
    }
    for (; (s = R.nextNode()) !== null && l.length < c; ) {
      if (s.nodeType === 1) {
        if (s.hasAttributes()) for (const u of s.getAttributeNames()) if (u.endsWith(gt)) {
          const $ = p[a++], S = s.getAttribute(u).split(T), oe = /([.?@])?(.*)/.exec($);
          l.push({ type: 1, index: n, name: oe[2], strings: S, ctor: oe[1] === "." ? Yt : oe[1] === "?" ? Kt : oe[1] === "@" ? Zt : fe }), s.removeAttribute(u);
        } else u.startsWith(T) && (l.push({ type: 6, index: n }), s.removeAttribute(u));
        if (vt.test(s.tagName)) {
          const u = s.textContent.split(T), $ = u.length - 1;
          if ($ > 0) {
            s.textContent = de ? de.emptyScript : "";
            for (let S = 0; S < $; S++) s.append(u[S], Q()), R.nextNode(), l.push({ type: 2, index: ++n });
            s.append(u[$], Q());
          }
        }
      } else if (s.nodeType === 8) if (s.data === mt) l.push({ type: 2, index: n });
      else {
        let u = -1;
        for (; (u = s.data.indexOf(T, u + 1)) !== -1; ) l.push({ type: 7, index: n }), u += T.length - 1;
      }
      n++;
    }
  }
  static createElement(e, t) {
    const i = N.createElement("template");
    return i.innerHTML = e, i;
  }
}
function j(r, e, t = r, i) {
  if (e === z) return e;
  let s = i !== void 0 ? t._$Co?.[i] : t._$Cl;
  const n = ee(e) ? void 0 : e._$litDirective$;
  return s?.constructor !== n && (s?._$AO?.(!1), n === void 0 ? s = void 0 : (s = new n(r), s._$AT(r, t, i)), i !== void 0 ? (t._$Co ??= [])[i] = s : t._$Cl = s), s !== void 0 && (e = j(r, s._$AS(r, e.values), s, i)), e;
}
class qt {
  constructor(e, t) {
    this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(e) {
    const { el: { content: t }, parts: i } = this._$AD, s = (e?.creationScope ?? N).importNode(t, !0);
    R.currentNode = s;
    let n = R.nextNode(), a = 0, c = 0, l = i[0];
    for (; l !== void 0; ) {
      if (a === l.index) {
        let h;
        l.type === 2 ? h = new ie(n, n.nextSibling, this, e) : l.type === 1 ? h = new l.ctor(n, l.name, l.strings, this, e) : l.type === 6 && (h = new Gt(n, this, e)), this._$AV.push(h), l = i[++c];
      }
      a !== l?.index && (n = R.nextNode(), a++);
    }
    return R.currentNode = N, s;
  }
  p(e) {
    let t = 0;
    for (const i of this._$AV) i !== void 0 && (i.strings !== void 0 ? (i._$AI(e, i, t), t += i.strings.length - 2) : i._$AI(e[t])), t++;
  }
}
class ie {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(e, t, i, s) {
    this.type = 2, this._$AH = d, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = i, this.options = s, this._$Cv = s?.isConnected ?? !0;
  }
  get parentNode() {
    let e = this._$AA.parentNode;
    const t = this._$AM;
    return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(e, t = this) {
    e = j(this, e, t), ee(e) ? e === d || e == null || e === "" ? (this._$AH !== d && this._$AR(), this._$AH = d) : e !== this._$AH && e !== z && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : jt(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== d && ee(this._$AH) ? this._$AA.nextSibling.data = e : this.T(N.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: i } = e, s = typeof i == "number" ? this._$AC(e) : (i.el === void 0 && (i.el = te.createElement($t(i.h, i.h[0]), this.options)), i);
    if (this._$AH?._$AD === s) this._$AH.p(t);
    else {
      const n = new qt(s, this), a = n.u(this.options);
      n.p(t), this.T(a), this._$AH = n;
    }
  }
  _$AC(e) {
    let t = tt.get(e.strings);
    return t === void 0 && tt.set(e.strings, t = new te(e)), t;
  }
  k(e) {
    Ne(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let i, s = 0;
    for (const n of e) s === t.length ? t.push(i = new ie(this.O(Q()), this.O(Q()), this, this.options)) : i = t[s], i._$AI(n), s++;
    s < t.length && (this._$AR(i && i._$AB.nextSibling, s), t.length = s);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const i = Ze(e).nextSibling;
      Ze(e).remove(), e = i;
    }
  }
  setConnected(e) {
    this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
  }
}
class fe {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(e, t, i, s, n) {
    this.type = 1, this._$AH = d, this._$AN = void 0, this.element = e, this.name = t, this._$AM = s, this.options = n, i.length > 2 || i[0] !== "" || i[1] !== "" ? (this._$AH = Array(i.length - 1).fill(new String()), this.strings = i) : this._$AH = d;
  }
  _$AI(e, t = this, i, s) {
    const n = this.strings;
    let a = !1;
    if (n === void 0) e = j(this, e, t, 0), a = !ee(e) || e !== this._$AH && e !== z, a && (this._$AH = e);
    else {
      const c = e;
      let l, h;
      for (e = n[0], l = 0; l < n.length - 1; l++) h = j(this, c[i + l], t, l), h === z && (h = this._$AH[l]), a ||= !ee(h) || h !== this._$AH[l], h === d ? e = d : e !== d && (e += (h ?? "") + n[l + 1]), this._$AH[l] = h;
    }
    a && !s && this.j(e);
  }
  j(e) {
    e === d ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}
class Yt extends fe {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === d ? void 0 : e;
  }
}
class Kt extends fe {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== d);
  }
}
class Zt extends fe {
  constructor(e, t, i, s, n) {
    super(e, t, i, s, n), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = j(this, e, t, 0) ?? d) === z) return;
    const i = this._$AH, s = e === d && i !== d || e.capture !== i.capture || e.once !== i.once || e.passive !== i.passive, n = e !== d && (i === d || s);
    s && this.element.removeEventListener(this.name, this, i), n && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}
class Gt {
  constructor(e, t, i) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = i;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    j(this, e);
  }
}
const Xt = Ie.litHtmlPolyfillSupport;
Xt?.(te, ie), (Ie.litHtmlVersions ??= []).push("3.3.3");
const Jt = (r, e, t) => {
  const i = t?.renderBefore ?? e;
  let s = i._$litPart$;
  if (s === void 0) {
    const n = t?.renderBefore ?? null;
    i._$litPart$ = s = new ie(e.insertBefore(Q(), n), n, void 0, t ?? {});
  }
  return s._$AI(r), s;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const ze = globalThis;
let b = class extends V {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const e = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= e.firstChild, e;
  }
  update(e) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Jt(t, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    super.connectedCallback(), this._$Do?.setConnected(!0);
  }
  disconnectedCallback() {
    super.disconnectedCallback(), this._$Do?.setConnected(!1);
  }
  render() {
    return z;
  }
};
b._$litElement$ = !0, b.finalized = !0, ze.litElementHydrateSupport?.({ LitElement: b });
const Qt = ze.litElementPolyfillSupport;
Qt?.({ LitElement: b });
(ze.litElementVersions ??= []).push("4.2.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const er = { attribute: !0, type: String, converter: ce, reflect: !1, hasChanged: Re }, tr = (r = er, e, t) => {
  const { kind: i, metadata: s } = t;
  let n = globalThis.litPropertyMetadata.get(s);
  if (n === void 0 && globalThis.litPropertyMetadata.set(s, n = /* @__PURE__ */ new Map()), i === "setter" && ((r = Object.create(r)).wrapped = !0), n.set(t.name, r), i === "accessor") {
    const { name: a } = t;
    return { set(c) {
      const l = e.get.call(this);
      e.set.call(this, c), this.requestUpdate(a, l, r, !0, c);
    }, init(c) {
      return c !== void 0 && this.C(a, void 0, r, c), c;
    } };
  }
  if (i === "setter") {
    const { name: a } = t;
    return function(c) {
      const l = this[a];
      e.call(this, c), this.requestUpdate(a, l, r, !0, c);
    };
  }
  throw Error("Unsupported decorator location: " + i);
};
function m(r) {
  return (e, t) => typeof t == "object" ? tr(r, e, t) : ((i, s, n) => {
    const a = s.hasOwnProperty(n);
    return s.constructor.createProperty(n, i), a ? Object.getOwnPropertyDescriptor(s, n) : void 0;
  })(r, e, t);
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function _(r) {
  return m({ ...r, state: !0, attribute: !1 });
}
const y = "–";
function O(r, e, t) {
  return new Intl.NumberFormat(e, {
    minimumFractionDigits: t,
    maximumFractionDigits: t
  }).format(r);
}
function w(r, e, t = !1) {
  return r === null ? y : `${t ? "~" : ""}${O(r, e, 3)} kWh`;
}
function rt(r, e, t = !1) {
  return r === null ? y : `${t ? "~" : ""}${O(r, e, 0)} kWh`;
}
function it(r, e, t) {
  if (r === null)
    return y;
  try {
    return new Intl.NumberFormat(e, {
      style: "currency",
      currency: t,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(r);
  } catch {
    return `${O(r, e, 0)} ${t}`;
  }
}
function st(r) {
  if (r === null)
    return y;
  const e = Math.round(r);
  return e < 60 ? `${e} min` : `${Math.round(e / 60)} h`;
}
function W(r, e, t) {
  if (r === null)
    return y;
  try {
    return new Intl.NumberFormat(e, { style: "currency", currency: t }).format(r);
  } catch {
    return `${O(r, e, 2)} ${t}`;
  }
}
function rr(r, e, t) {
  if (r === null)
    return y;
  try {
    return `${new Intl.NumberFormat(e, {
      style: "currency",
      currency: t,
      minimumFractionDigits: 3,
      maximumFractionDigits: 4
    }).format(r)} / kWh`;
  } catch {
    return `${O(r, e, 4)} ${t} / kWh`;
  }
}
function E(r) {
  if (r === null)
    return y;
  const e = Math.round(r);
  if (e < 60)
    return `${e} min`;
  const t = Math.floor(e / 60), i = String(e % 60).padStart(2, "0");
  return `${t}:${i} h`;
}
function M(r, e) {
  return r === null ? y : `${O(r, e, 0)} %`;
}
function Fe(r, e) {
  return r === null ? y : `${O(r, e, 0)} km`;
}
function yt(r, e) {
  return r === null ? y : `${O(r, e, 1)} kW`;
}
function I(r, e, t) {
  return r === null ? y : new Intl.DateTimeFormat(e, {
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: t
  }).format(new Date(r));
}
function he(r, e, t) {
  return r === null ? y : new Intl.DateTimeFormat(e, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: t
  }).format(new Date(r));
}
function be(r, e, t) {
  return new Intl.DateTimeFormat(e, { month: t, timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, r - 1, 1))
  );
}
function ge(r, e) {
  const t = () => e();
  return r.connection.addEventListener("ready", t), () => r.connection.removeEventListener("ready", t);
}
function ir(r) {
  return r.failed ? { kind: "retry" } : r.started ? { kind: "reload", year: r.year, open: r.open } : { kind: "none" };
}
const sr = "component.ev_charging.selector.panel.options.";
function F(r) {
  return (e, t) => {
    const i = r[sr + e];
    return i === void 0 ? e : t ? i.replace(
      /\{(\w+)\}/g,
      (s, n) => n in t ? String(t[n]) : s
    ) : i;
  };
}
const we = /* @__PURE__ */ new Map();
function se(r) {
  const e = r.language;
  let t = we.get(e);
  return t === void 0 && (t = r.callWS({
    type: "frontend/get_translations",
    language: e,
    category: "selector",
    integration: ["ev_charging"]
  }).then((i) => F(i.resources)), t.catch(() => we.delete(e)), we.set(e, t)), t;
}
const He = 6e4;
function nr(r, e, t) {
  if (r.net_duration_min === null)
    return null;
  const i = r.state === "charging";
  return r.net_duration_min + (i ? (t - e) / He : 0);
}
function ar(r, e) {
  return r.session_start === null ? null : Math.max((e - new Date(r.session_start).getTime()) / He, 0);
}
function or(r, e) {
  if (r.charge_end === null)
    return null;
  const t = (new Date(r.charge_end).getTime() - e) / He;
  return t > 0 ? t : null;
}
function lr(r) {
  const e = r.energy_grid_kwh, t = r.energy_solar_kwh;
  return e === null || t === null || e + t <= 0 ? null : t / (e + t) * 100;
}
function cr(r) {
  let e = 0, t = 0;
  for (const i of r)
    i.energy_grid_kwh !== null && i.energy_solar_kwh !== null && (e += i.energy_grid_kwh, t += i.energy_solar_kwh);
  return e + t > 0 ? t / (e + t) * 100 : null;
}
function Te(r, e) {
  const t = (i) => new Intl.DateTimeFormat("en-CA", {
    timeZone: e.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(i);
  return t(new Date(r).getTime()) === t(e.now) ? he(r, e.locale, e.timeZone) : I(r, e.locale, e.timeZone);
}
function dr(r) {
  return r("live_title");
}
function hr(r, e) {
  if (r.kind === "external")
    return e("live_block_external");
  const t = r.wallbox?.name.trim();
  return t || e("live_title");
}
function ur(r, e, t) {
  if (r.soc_start === null && r.soc === null)
    return null;
  const i = r.soc_start !== null && r.soc !== null ? `${M(r.soc_start, t)} → ${M(r.soc, t)}` : M(r.soc ?? r.soc_start, t);
  return r.soc_target === null ? i : `${i} (${e("live_soc_target", { target: r.soc_target })})`;
}
function _r(r, e, t) {
  const i = [
    r.odometer_km === null ? null : Fe(r.odometer_km, t),
    ur(r, e, t)
  ].filter((s) => s !== null);
  return i.length === 0 ? null : i.join(" · ");
}
function pr(r, e, t) {
  return r.charge_end !== null ? he(r.charge_end, t.locale, t.timeZone) : r.charge_end_missing === "no_power" ? e("live_charge_end_no_power") : null;
}
const fr = {
  ac: "charge_type_ac",
  dc: "charge_type_dc"
};
function gr(r, e) {
  return r.charge_type === null ? null : e(fr[r.charge_type]);
}
function mr(r, e) {
  switch (r.plug?.state) {
    case "not_connected":
      return e("live_idle_not_connected");
    case "unavailable":
      return e("live_idle_plug_unavailable");
    default:
      return e("live_idle");
  }
}
function vr(r, e, t) {
  const i = r.state_since === null ? null : Te(r.state_since, t);
  switch (r.state) {
    case "candidate":
      return e("live_status_candidate");
    case "charging":
      return i === null ? e("live_state_charging") : e("live_status_charging", { time: i });
    case "paused":
      return r.waiting_for_power ? e("live_status_waiting_for_power") : i === null ? e("live_status_paused") : e("live_status_paused_since", { time: i });
    case "error":
      return i === null ? e("live_state_error") : e("live_status_error", { time: i });
    case "awaiting_final":
      return e("live_status_awaiting_final");
    default:
      return e("live_idle");
  }
}
function $r(r, e) {
  return r.phase_count === 0 ? null : r.phase_count === 1 ? e("live_phase_one") : e("live_phase_other", { count: r.phase_count });
}
function yr(r, e, t) {
  const i = r.plug;
  if (i === null)
    return "";
  switch (i.state) {
    case "connected":
      return e("live_plug_connected");
    case "not_connected":
      return e("live_plug_not_connected");
    default:
      return i.unavailable_since !== null && i.timeout_at !== null ? e("live_plug_unavailable_timeout", {
        since: Te(i.unavailable_since, t),
        timeout: Te(i.timeout_at, t)
      }) : e("live_plug_unavailable");
  }
}
function br(r, e) {
  return r.vehicle_guest ? e("live_vehicle_guest") : r.vehicle !== null ? r.vehicle.name : r.identification_decided ? e("unassigned") : e("live_assign_detecting");
}
const wr = {
  rfid: "identification_rfid",
  emaid: "identification_emaid",
  vehicle_api: "identification_vehicle_api",
  manual: "identification_manual"
};
function bt(r, e) {
  const t = r.identification_source;
  if (!r.identification_decided || r.vehicle === null || t === null)
    return null;
  const i = wr[t];
  return i === void 0 ? null : e("live_assign_via", { source: e(i) });
}
function xr(r, e) {
  const t = r.identification_read;
  if (t === null || t.state === "read" && bt(r, e) !== null)
    return null;
  switch (t.state) {
    case "reading":
      return e("live_read_reading", {
        sequence: t.sequence,
        attempt: t.attempt,
        max: t.max_attempts
      });
    case "waiting":
      return e("live_read_waiting");
    case "read":
      return e("live_read_done");
    default:
      return e("live_read_unreadable");
  }
}
function Sr(r, e) {
  if (r.counter === null || r.counter.authoritative === null)
    return null;
  const { authoritative: t, switched: i } = r.counter, s = e(t === "total" ? "live_counter_total" : "live_counter_session");
  return i ? e("live_counter_switched", { counter: s }) : e("live_counter", { counter: s });
}
function kr(r, e, t) {
  const i = r.energy_unallocated_kwh;
  return i === null || i <= 0 ? null : e("live_unallocated", { energy: w(i, t) });
}
function Er(r, e) {
  return r.sources === null ? { split: null, cost: null } : {
    split: r.energy_grid_kwh === null && !r.sources.grid_balance ? e("live_missing_split") : null,
    cost: r.cost === null && !r.sources.grid_price ? e("live_missing_cost") : null
  };
}
function Cr(r, e) {
  return r.charge_error_source === "wallbox" ? e("flag_charge_error_wallbox") : r.charge_error_source === "vehicle" ? e("flag_charge_error_vehicle") : null;
}
const C = x`
  :host {
    color: var(--primary-text-color);
    font-family: var(--paper-font-body1_-_font-family, inherit);
    --ev-muted: var(--secondary-text-color);
    --ev-line: var(--divider-color, rgba(127, 127, 127, 0.3));
    --ev-surface: var(--card-background-color, var(--ha-card-background, #fff));
    --ev-radius: var(--ha-card-border-radius, 12px);
    --ev-accent: var(--primary-color, #03a9f4);
    --ev-head-bg: color-mix(in srgb, var(--primary-text-color, #000) 5%, transparent);
  }

  * {
    box-sizing: border-box;
  }

  .muted {
    color: var(--ev-muted);
  }

  .spinner {
    width: 28px;
    height: 28px;
    margin: 32px auto;
    border: 3px solid var(--ev-line);
    border-top-color: var(--ev-accent);
    border-radius: 50%;
    animation: ev-spin 0.9s linear infinite;
  }

  @keyframes ev-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .message {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 24px 8px;
    color: var(--ev-muted);
    text-align: center;
  }

  button,
  select {
    font: inherit;
    color: inherit;
  }

  select {
    max-width: 100%;
    padding: 6px 8px;
    background: var(--ev-surface);
    border: 1px solid var(--ev-line);
    border-radius: 8px;
  }

  button.text {
    padding: 6px 14px;
    background: transparent;
    border: 1px solid var(--ev-accent);
    border-radius: 8px;
    color: var(--ev-accent);
    cursor: pointer;
  }

  button:focus-visible,
  select:focus-visible,
  summary:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--ev-accent);
    outline-offset: 2px;
  }

  .chip {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--ev-accent) 20%, transparent);
    color: var(--primary-text-color);
    font-size: 0.9em;
    font-weight: 500;
    line-height: 1.3;
    white-space: nowrap;
  }

  .chip.warn {
    background: var(--warning-color, #ff9800);
    color: #1b1b1b;
  }

  .chip.alert {
    background: var(--error-color, #db4437);
    color: #fff;
  }

  .vehicle.unassigned {
    color: var(--ev-muted);
    font-style: italic;
  }
`;
var Ar = Object.defineProperty, P = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && Ar(e, t, s), s;
};
const Tr = "ev_charging/live/subscribe", Mr = 1e3;
class A extends b {
  constructor() {
    super(...arguments), this._config = {}, this._received = 0, this._now = Date.now(), this._failed = !1, this._noWallbox = !1, this._started = !1;
  }
  setConfig(e) {
    this._config = e;
  }
  getCardSize() {
    return 5;
  }
  static getStubConfig() {
    return {};
  }
  connectedCallback() {
    super.connectedCallback(), this._timer = window.setInterval(() => {
      this._live?.some((e) => e.active) && (this._now = Date.now());
    }, Mr), this.hass && this._started && this._subscribe(this.hass), this.hass && this._watchConnection(this.hass);
  }
  disconnectedCallback() {
    window.clearInterval(this._timer), this._release(), this._connectionUnsub?.(), this._connectionUnsub = void 0, super.disconnectedCallback();
  }
  // Home Assistant sets hass on every state change; only the first one starts the card.
  shouldUpdate(e) {
    return !(e.size === 1 && e.has("hass") && this._started);
  }
  willUpdate(e) {
    e.has("hass") && this.hass && !this._started && (this._started = !0, this._start(this.hass), this._watchConnection(this.hass));
  }
  // A load that raced a reconnect leaves the card failed; retry once the
  // connection is back instead of waiting only for a manual click.
  _watchConnection(e) {
    this._connectionUnsub || (this._connectionUnsub = ge(e, () => {
      (this._failed || this._noWallbox) && this.hass && this._subscribe(this.hass);
    }));
  }
  async _start(e) {
    try {
      this._t = await se(e);
    } catch (t) {
      console.error("ev_charging: loading translations failed", t), this._t = F({});
    }
    await this._subscribe(e);
  }
  async _subscribe(e) {
    this._release(), this._failed = !1, this._noWallbox = !1;
    const t = e.connection.subscribeMessage(
      (i) => {
        this._live = i, this._received = Date.now(), this._now = this._received;
      },
      { type: Tr }
    );
    this._unsubscribe = t;
    try {
      await t;
    } catch (i) {
      this._unsubscribe = void 0, i.code === "not_found" ? this._noWallbox = !0 : (console.error("ev_charging: subscribing to the live values failed", i), this._failed = !0);
    }
  }
  _release() {
    const e = this._unsubscribe;
    this._unsubscribe = void 0, e?.then(
      (t) => t(),
      () => {
      }
    );
  }
  _retry() {
    this.hass && this._subscribe(this.hass);
  }
  _row(e, t) {
    return o`<div class="row">
      <dt>${e}</dt>
      <dd>${t}</dd>
    </div>`;
  }
  // The vehicle with its odometer and state of charge in a muted line below.
  _vehicle(e, t, i) {
    const s = !e.vehicle_guest && e.vehicle === null, n = _r(e, t, i);
    return o`<div class="vehicle ${s ? "unassigned" : ""}">${br(e, t)}</div>
      ${n === null ? d : o`<div class="vehicle-details">${n}</div>`}`;
  }
  _format(e) {
    return {
      locale: e.locale?.language ?? e.language,
      timeZone: e.config.time_zone,
      now: this._now
    };
  }
  // The state of the session and where it came from: what it is doing, the plug,
  // the assignment and the reading of the identification. The plug only applies
  // to the wallbox block; an external block never carries one.
  _status(e, t, i) {
    const s = $r(e, t), n = [
      bt(e, t),
      e.kind === "wallbox" ? yr(e, t, i) : null,
      xr(e, t)
    ].filter((a) => a !== null && a !== "");
    return o`<div class="status">
      <div class="state">
        ${vr(e, t, i)}${s === null ? d : o` · ${s}`}
      </div>
      ${n.map((a) => o`<div class="line">${a}</div>`)}
    </div>`;
  }
  // The data situation: which counter carries the energy, and energy that could
  // not be assigned. Wallbox blocks only; an external block has neither.
  _situation(e, t, i) {
    const s = [Sr(e, t), kr(e, t, i)].filter(
      (n) => n !== null
    );
    return s.length === 0 ? d : o`<div class="situation">${s.map((n) => o`<div>${n}</div>`)}</div>`;
  }
  _flags(e, t) {
    const i = [], s = Cr(e, t);
    return s !== null && i.push(o`<span class="chip alert">${s}</span>`), e.location_conflict && i.push(o`<span class="chip warn">${t("flag_location_conflict")}</span>`), e.identification_conflict && i.push(o`<span class="chip warn">${t("flag_identification_conflict")}</span>`), e.flagged && i.push(o`<span class="chip warn">${t("status_flagged")}</span>`), i.length === 0 ? d : o`<div class="flags">${i}</div>`;
  }
  // Wallbox blocks show the grid/solar split, the cost and the price; external
  // blocks never have those and show the address, charge type and range instead.
  _details(e, t, i) {
    const s = i.locale?.language ?? i.language, n = e.currency || i.config.currency, a = pr(e, t, {
      locale: s,
      timeZone: i.config.time_zone,
      now: this._now
    }), c = a === null ? d : this._row(t("live_charge_end"), a);
    let l = d, h = d;
    if (e.kind === "wallbox") {
      const p = lr(e), u = Er(e, t), $ = e.energy_grid_kwh === null || e.energy_solar_kwh === null ? u.split === null ? d : this._row(`${t("detail_energy_grid")} / ${t("detail_energy_solar")}`, u.split) : this._row(
        `${t("detail_energy_grid")} / ${t("detail_energy_solar")}`,
        `${w(e.energy_grid_kwh, s)} / ${w(
          e.energy_solar_kwh,
          s
        )}${p === null ? "" : ` (${t("live_solar_share", { percent: Math.round(p) })})`}`
      ), S = e.effective_price === null ? d : this._row(t("live_price"), rr(e.effective_price, s, n));
      l = o`${$}
        ${this._row(t("live_cost"), u.cost ?? W(e.cost, s, n))}
        ${S}`;
    } else {
      const p = gr(e, t), u = or(e, this._now);
      l = o`
        ${e.address === null ? d : this._row(t("live_address"), e.address)}
        ${p === null ? d : this._row(t("live_charge_type"), p)}
        ${e.range_km === null ? d : this._row(t("live_range"), Fe(e.range_km, s))}
      `, h = u === null ? d : this._row(t("live_remaining_time"), E(u));
    }
    return o`<dl>
      ${this._row(t("live_power"), yt(e.charge_power_kw, s))}
      ${this._row(t("live_energy"), w(e.energy_kwh, s, e.energy_is_estimate))}
      ${l}
      ${this._row(
      t("live_charge_time"),
      E(nr(e, this._received, this._now))
    )}
      ${this._row(t("live_plug_time"), E(ar(e, this._now)))}
      ${c} ${h}
    </dl>`;
  }
  // One block: the wallbox's own session, or one vehicle's own external session.
  _block(e, t, i) {
    const s = hr(e, t);
    if (!e.active)
      return o`<div class="block">
        <h3><span>${s}</span></h3>
        <div class="message">${mr(e, t)}</div>
      </div>`;
    const n = `live_state_${e.state}`;
    return o`<div class="block">
      <h3>
        <span>${s}</span>
        <span class="chip ${e.state === "error" ? "alert" : ""}">${t(n)}</span>
      </h3>
      ${this._vehicle(e, t, i.locale?.language ?? i.language)}
      ${this._status(e, t, this._format(i))}
      ${this._details(e, t, i)}
      ${this._situation(e, t, i.locale?.language ?? i.language)}
      ${this._flags(e, t)}
    </div>`;
  }
  render() {
    const e = this._t, t = this.hass;
    if (!e || !t)
      return o`<div class="spinner" role="progressbar"></div>`;
    const i = this._config.title ?? dr(e);
    if (this._noWallbox)
      return o`<h2>${i}</h2>
        <div class="message">${e("live_no_wallbox")}</div>`;
    if (this._failed)
      return o`<h2>${i}</h2>
        <div class="message">
          <span>${e("load_error")}</span>
          <button class="text" @click=${() => this._retry()}>${e("retry")}</button>
        </div>`;
    const s = this._live;
    return s === void 0 ? o`<h2>${i}</h2>
        <div class="spinner" role="progressbar"></div>` : o`<h2>${i}</h2>
      ${s.map((n) => this._block(n, e, t))}`;
  }
  static {
    this.styles = [
      C,
      x`
      :host {
        display: block;
        padding: 16px;
        background: var(--ha-card-background, var(--card-background-color, #fff));
        border: var(--ha-card-border-width, 1px) solid
          var(--ha-card-border-color, var(--divider-color, transparent));
        border-radius: var(--ha-card-border-radius, 12px);
        box-shadow: var(--ha-card-box-shadow, none);
      }

      h2 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 0 0 8px;
        font-size: 1.1em;
        font-weight: 500;
      }

      .block + .block {
        margin-top: 20px;
        padding-top: 16px;
        border-top: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
      }

      h3 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 0 0 8px;
        font-size: 1em;
        font-weight: 500;
      }

      .vehicle {
        font-size: 1.3em;
        font-weight: 500;
      }

      .vehicle-details {
        color: var(--ev-muted);
        font-size: 0.9em;
      }

      .vehicle,
      .vehicle-details {
        overflow-wrap: anywhere;
      }

      .status {
        margin: 8px 0 12px;
      }

      .status .state {
        font-weight: 500;
      }

      .status .line,
      .situation {
        color: var(--ev-muted);
        font-size: 0.9em;
      }

      .situation {
        margin-top: 12px;
      }

      dl {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px 16px;
        margin: 0;
      }

      .row {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }


      dt {
        color: var(--ev-muted);
        font-size: 0.85em;
      }

      dd {
        margin: 0;
        font-variant-numeric: tabular-nums;
        overflow-wrap: anywhere;
      }

      .flags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 12px;
      }
    `
    ];
  }
}
P([
  m({ attribute: !1 })
], A.prototype, "hass");
P([
  _()
], A.prototype, "_config");
P([
  _()
], A.prototype, "_t");
P([
  _()
], A.prototype, "_live");
P([
  _()
], A.prototype, "_received");
P([
  _()
], A.prototype, "_now");
P([
  _()
], A.prototype, "_failed");
P([
  _()
], A.prototype, "_noWallbox");
async function wt(r, e) {
  return (await r.callWS({
    type: "ev_charging/sessions/list",
    ...e
  })).sessions;
}
function Or(r, e) {
  return r.callWS({ type: "ev_charging/sessions/list", year: e });
}
async function Pr(r) {
  return (await r.callWS({
    type: "ev_charging/vehicles/list"
  })).vehicles;
}
async function Ur(r) {
  return (await r.callWS({ type: "ev_charging/sessions/open" })).sessions;
}
async function Dr(r, e, t) {
  return (await r.callWS({
    type: "ev_charging/sessions/update",
    session_id: e,
    ...t
  })).session;
}
async function Rr(r, e) {
  await r.callWS({ type: "ev_charging/sessions/delete", session_id: e });
}
async function Ir(r, e) {
  return (await r.callWS({
    type: "ev_charging/sessions/close_followup",
    session_id: e
  })).session;
}
async function Nr(r, e) {
  return (await r.callWS({
    type: "ev_charging/sessions/resolve_flag",
    session_id: e
  })).session;
}
async function zr(r, e, t) {
  return (await r.callWS({
    type: "ev_charging/sessions/correct_vehicle",
    session_id: e,
    vehicle_id: t
  })).session;
}
async function Fr(r, e) {
  return (await r.callWS({
    type: "ev_charging/sessions/create",
    ...e
  })).session;
}
function nt(r, e, t, i) {
  return r.callWS({
    type: "ev_charging/sessions/merge",
    session_ids: e,
    odometer_km: t,
    dry_run: i
  });
}
async function Hr(r) {
  return (await r.callWS({ type: "ev_charging/transfer/status" })).enabled;
}
async function Vr(r) {
  return (await r.callWS({
    type: "ev_charging/transfer/export"
  })).file;
}
async function at(r, e, t) {
  return (await r.callWS({
    type: "ev_charging/transfer/import",
    file: e,
    confirm: t
  })).summary;
}
const xt = "__unassigned__", Ve = "__none__", ue = {
  vehicle: "",
  location: "",
  chargeType: "",
  card: "",
  status: ""
};
function re(r, e) {
  const t = new Intl.DateTimeFormat("en-US", {
    timeZone: e,
    year: "numeric",
    month: "numeric"
  }).formatToParts(r), i = (s) => Number(t.find((n) => n.type === s)?.value ?? 0);
  return { year: i("year"), month: i("month") };
}
function St(r, e = !1) {
  return r ? e ? ["overview", "detail", "correction", "transfer"] : ["overview", "detail", "correction"] : ["overview", "detail"];
}
function Lr(r, e, t = !1) {
  return St(e, t).includes(r) ? r : "overview";
}
function jr(r, e) {
  return { view: "overview", ...re(r, e), filters: { ...ue } };
}
function Wr(r, e, t) {
  const i = r * 12 + (e - 1) + t;
  return { year: Math.floor(i / 12), month: i % 12 + 1 };
}
const kt = [
  ["vehicle", "vehicle"],
  ["location", "location"],
  ["chargeType", "charge_type"],
  ["status", "status"]
];
function Br(r) {
  const e = new URLSearchParams({ year: String(r.year), month: String(r.month) });
  for (const [t, i] of kt)
    r.filters[t] !== "" && e.set(i, r.filters[t]);
  return `/${r.view}?${e.toString()}`;
}
function qr(r, e) {
  const t = {}, i = r.split("/").filter((h) => h !== "")[0];
  i === "overview" || i === "detail" || i === "correction" || i === "transfer" ? t.view = i : i === "followup" && (t.view = "correction");
  const s = new URLSearchParams(e), n = Number(s.get("year")), a = Number(s.get("month"));
  Number.isInteger(n) && n >= 1e3 && n <= 9999 && Number.isInteger(a) && a >= 1 && a <= 12 && (t.year = n, t.month = a);
  const c = { ...ue };
  let l = !1;
  for (const [h, p] of kt) {
    const u = s.get(p);
    u && (c[h] = u, l = !0);
  }
  return l && (t.filters = c), t;
}
function xe(r) {
  const e = r.reduce((t, i) => t + (i ?? 0), 0);
  return Math.round(e * 1e4) / 1e4;
}
function J(r) {
  return {
    count: r.length,
    energy_kwh: xe(r.map((e) => e.energy_kwh)),
    energy_is_estimate: r.some((e) => e.energy_is_estimate),
    cost: xe(r.map((e) => e.cost)),
    charge_duration_min: xe(r.map((e) => e.charge_duration_min)),
    open_followups: r.filter(
      (e) => e.status !== "complete" || e.open_fields.length > 0
    ).length
  };
}
function Yr(r, e) {
  return re(new Date(r.plug_start), e).month;
}
function Me(r, e, t) {
  return r.filter((i) => Yr(i, t) === e);
}
function Kr(r, e) {
  return Array.from({ length: 12 }, (t, i) => ({
    month: i + 1,
    ...J(Me(r, i + 1, e))
  }));
}
function Zr(r) {
  const e = r.filter((i) => i.location === "external"), t = r.filter((i) => i.location !== "external");
  return {
    all: J(r),
    internal: J(t),
    external: J(e)
  };
}
function Gr(r) {
  let e = null;
  return r.latitude !== null && r.longitude !== null ? e = `${r.latitude},${r.longitude}` : r.address && (e = r.address), e === null ? null : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e)}`;
}
function Xr(r) {
  return Object.values(r).some((e) => e !== "");
}
function Se(r, e) {
  return r.filter((t) => {
    if (e.vehicle === xt) {
      if (t.vehicle_id !== null) return !1;
    } else if (e.vehicle !== "" && t.vehicle_id !== e.vehicle)
      return !1;
    if (e.location !== "" && t.location !== e.location || e.chargeType !== "" && t.charge_type !== e.chargeType || e.status !== "" && t.status !== e.status) return !1;
    if (e.card === Ve) {
      if (t.card_uid !== null) return !1;
    } else if (e.card !== "" && t.card_uid !== e.card)
      return !1;
    return !0;
  });
}
function Jr(r, e) {
  const t = /* @__PURE__ */ new Map();
  for (const i of r)
    t.set(i.id, i.name);
  for (const i of e)
    i.vehicle_id !== null && !t.has(i.vehicle_id) && t.set(i.vehicle_id, i.vehicle_name ?? i.vehicle_id);
  return [...t].map(([i, s]) => ({ value: i, label: s }));
}
function Qr(r, e, t) {
  const i = new Set(
    e.map((n) => n.card_uid).filter((n) => n !== null)
  ), s = /* @__PURE__ */ new Map();
  for (const n of r) {
    const a = [...i].find(
      (c) => c !== "" && (n.uid.startsWith(c) || n.uid.endsWith(c))
    );
    s.set(a ?? n.uid, n.label || n.uid);
  }
  for (const n of e)
    n.card_uid !== null && !s.has(n.card_uid) && s.set(n.card_uid, n.card_label || n.card_uid);
  return t !== "" && t !== Ve && !s.has(t) && s.set(t, t), [...s].map(([n, a]) => ({ value: n, label: a }));
}
function ei(r, e, t) {
  return [.../* @__PURE__ */ new Set([...r, e, t])].sort((i, s) => s - i);
}
function ti(r) {
  return r.phases_recorded ? r.phases.length === 0 ? "detail_no_phases" : null : "detail_phases_not_recorded";
}
var ri = Object.defineProperty, ne = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && ri(e, t, s), s;
};
const ii = 600 * 1e3, si = "ev_charging/live/subscribe";
class B extends b {
  constructor() {
    super(...arguments), this._config = {}, this._failed = !1, this._started = !1, this._activeCount = 0;
  }
  setConfig(e) {
    this._config = e;
  }
  getCardSize() {
    return 3;
  }
  static getStubConfig() {
    return {};
  }
  connectedCallback() {
    super.connectedCallback(), this._timer = window.setInterval(() => {
      this.hass && this._started && !this._failed && this._load(this.hass, !0);
    }, ii), this.hass && this._started && this._watchSessions(this.hass), this.hass && this._watchConnection(this.hass);
  }
  disconnectedCallback() {
    window.clearInterval(this._timer), this._release(), this._connectionUnsub?.(), this._connectionUnsub = void 0, super.disconnectedCallback();
  }
  // Home Assistant sets hass on every state change; only the first one starts the card.
  shouldUpdate(e) {
    return !(e.size === 1 && e.has("hass") && this._started);
  }
  willUpdate(e) {
    e.has("hass") && this.hass && !this._started && (this._started = !0, this._start(this.hass), this._watchConnection(this.hass));
  }
  // A load that raced a reconnect leaves the card failed; retry once the
  // connection is back instead of waiting only for a manual click.
  _watchConnection(e) {
    this._connectionUnsub || (this._connectionUnsub = ge(e, () => {
      this._failed && this._retry();
    }));
  }
  async _start(e) {
    try {
      this._t = await se(e);
    } catch (t) {
      console.error("ev_charging: loading translations failed", t), this._t = F({}), this._failed = !0;
      return;
    }
    this._watchSessions(e), await this._load(e, !1);
  }
  // Any running session ending changes the month, so it is worth a reload.
  _watchSessions(e) {
    this._release(), this._unsubscribe = e.connection.subscribeMessage(
      (t) => {
        const i = t.filter((s) => s.active).length;
        i < this._activeCount && this.hass && this._load(this.hass, !0), this._activeCount = i;
      },
      { type: si }
    ), this._unsubscribe.catch(() => {
      this._unsubscribe = void 0;
    });
  }
  _release() {
    const e = this._unsubscribe;
    this._unsubscribe = void 0, e?.then(
      (t) => t(),
      () => {
      }
    );
  }
  async _load(e, t) {
    const { year: i, month: s } = re(/* @__PURE__ */ new Date(), e.config.time_zone);
    try {
      this._sessions = await wt(e, { year: i, month: s }), this._failed = !1;
    } catch (n) {
      console.error("ev_charging: loading sessions failed", n), t || (this._failed = !0);
    }
  }
  _retry() {
    this.hass && (this._failed = !1, this._started = !1, this.requestUpdate());
  }
  _row(e, t) {
    return o`<div class="row">
      <dt>${e}</dt>
      <dd>${t}</dd>
    </div>`;
  }
  render() {
    const e = this._t, t = this.hass;
    if (!e || !t)
      return o`<div class="spinner" role="progressbar"></div>`;
    if (this._failed)
      return o`<div class="message">
        <span>${e("load_error")}</span>
        <button class="text" @click=${() => this._retry()}>${e("retry")}</button>
      </div>`;
    const i = t.locale?.language ?? t.language, { year: s, month: n } = re(/* @__PURE__ */ new Date(), t.config.time_zone), a = this._config.title ?? new Intl.DateTimeFormat(i, { month: "long", year: "numeric", timeZone: "UTC" }).format(
      new Date(Date.UTC(s, n - 1, 1))
    );
    if (this._sessions === void 0)
      return o`<h2>${a}</h2>
        <div class="spinner" role="progressbar"></div>`;
    const c = J(this._sessions), l = cr(this._sessions);
    return o`
      <h2>${a}</h2>
      <dl>
        ${this._row(e("total_energy"), w(c.energy_kwh, i, c.energy_is_estimate))}
        ${this._row(e("total_cost"), W(c.cost, i, t.config.currency))}
        ${this._row(e("month_solar_share"), M(l, i))}
      </dl>
    `;
  }
  static {
    this.styles = [
      C,
      x`
      :host {
        display: block;
        padding: 16px;
        background: var(--ha-card-background, var(--card-background-color, #fff));
        border: var(--ha-card-border-width, 1px) solid
          var(--ha-card-border-color, var(--divider-color, transparent));
        border-radius: var(--ha-card-border-radius, 12px);
        box-shadow: var(--ha-card-box-shadow, none);
      }

      h2 {
        margin: 0 0 8px;
        font-size: 1.1em;
        font-weight: 500;
      }

      dl {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 8px 16px;
        margin: 0;
      }

      .row {
        display: flex;
        flex-direction: column;
      }

      dt {
        color: var(--ev-muted);
        font-size: 0.85em;
      }

      dd {
        margin: 0;
        font-size: 1.2em;
        font-variant-numeric: tabular-nums;
      }
    `
    ];
  }
}
ne([
  m({ attribute: !1 })
], B.prototype, "hass");
ne([
  _()
], B.prototype, "_config");
ne([
  _()
], B.prototype, "_t");
ne([
  _()
], B.prototype, "_sessions");
ne([
  _()
], B.prototype, "_failed");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const ni = { ATTRIBUTE: 1 }, ai = (r) => (...e) => ({ _$litDirective$: r, values: e });
class oi {
  constructor(e) {
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AT(e, t, i) {
    this._$Ct = e, this._$AM = t, this._$Ci = i;
  }
  _$AS(e, t) {
    return this.update(e, t);
  }
  update(e, t) {
    return this.render(...t);
  }
}
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const G = ai(class extends oi {
  constructor(r) {
    if (super(r), r.type !== ni.ATTRIBUTE || r.name !== "class" || r.strings?.length > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
  }
  render(r) {
    return " " + Object.keys(r).filter((e) => r[e]).join(" ") + " ";
  }
  update(r, [e]) {
    if (this.st === void 0) {
      this.st = /* @__PURE__ */ new Set(), r.strings !== void 0 && (this.nt = new Set(r.strings.join(" ").split(/\s/).filter((i) => i !== "")));
      for (const i in e) e[i] && !this.nt?.has(i) && this.st.add(i);
      return this.render(e);
    }
    const t = r.element.classList;
    for (const i of this.st) i in e || (t.remove(i), this.st.delete(i));
    for (const i in e) {
      const s = !!e[i];
      s === this.st.has(i) || this.nt?.has(i) || (s ? (t.add(i), this.st.add(i)) : (t.remove(i), this.st.delete(i)));
    }
    return z;
  }
});
function Oe(r, e) {
  return r.vehicle_id === null ? e("unassigned") : r.vehicle_name ?? r.vehicle_id;
}
const li = [
  "vehicle_id",
  "soc_start",
  "soc_end",
  "odometer_km",
  "energy_kwh",
  "energy_grid_kwh",
  "energy_solar_kwh",
  "cost",
  "address"
];
function ci(r) {
  return li.includes(r);
}
function di(r, e) {
  return ci(r) ? e(`field_${r}`) : r;
}
function hi(r, e) {
  return r.includes(e) ? r.filter((t) => t !== e) : [...r, e];
}
function ui(r, e) {
  const t = new Set(e.map((i) => i.id));
  return r.filter((i) => t.has(i));
}
function ot(r, e) {
  const t = new Set(r);
  return e.filter((i) => t.has(i.id) && i.odometer_km === null).sort((i, s) => Date.parse(i.plug_start) - Date.parse(s.plug_start));
}
function _i(r, e) {
  const t = {};
  for (const i of r) {
    const s = e[i.id]?.trim();
    if (!s)
      continue;
    const n = Number(s);
    Number.isFinite(n) && n >= 0 && (t[i.id] = n);
  }
  return t;
}
const pi = "M12,11.5A2.5,2.5 0 0,1 9.5,9A2.5,2.5 0 0,1 12,6.5A2.5,2.5 0 0,1 14.5,9A2.5,2.5 0 0,1 12,11.5M12,2A7,7 0 0,0 5,9C5,14.25 12,22 12,22C12,22 19,14.25 19,9A7,7 0 0,0 12,2Z";
function v(r, e) {
  return e === null || e === "" || e === y ? d : o`<dt class="muted">${r}</dt>
    <dd>${e}</dd>`;
}
function fi(r, e) {
  const t = Gr(r);
  return r.address === null && t === null ? null : o`${r.address ?? d}${t === null ? d : o`<a
        class="map"
        href=${t}
        target="_blank"
        rel="noopener noreferrer"
        title=${e("detail_map_link")}
        aria-label=${e("detail_map_link")}
        ><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d=${pi} fill="currentColor"></path></svg
        >${r.address === null ? e("detail_map_link") : d}</a
      >`}`;
}
function gi(r, e, t) {
  const i = ti(r);
  if (i !== null)
    return o`<p class="muted">${e(i)}</p>`;
  const s = t.locale.language, n = t.config.time_zone;
  return o`<table class="phases">
    <caption>
      ${e("detail_phases")}
    </caption>
    <thead>
      <tr>
        <th>${e("phase_start")}</th>
        <th>${e("phase_end")}</th>
        <th class="num">${e("phase_duration")}</th>
        <th class="num">${e("total_energy")}</th>
        <th class="num">${e("total_cost")}</th>
      </tr>
    </thead>
    <tbody>
      ${r.phases.map(
    (a) => o`<tr>
          <td>${he(a.start, s, n)}</td>
          <td>${he(a.end, s, n)}</td>
          <td class="num">${E(a.duration_min)}</td>
          <td class="num">${w(a.energy_kwh, s)}</td>
          <td class="num">${W(a.cost, s, t.config.currency)}</td>
        </tr>`
  )}
    </tbody>
  </table>`;
}
function Et(r, e, t) {
  const i = t.locale.language, s = t.config.time_zone, n = e("detail_not_recorded"), a = r.soc_start === null && r.soc_end === null ? null : `${M(r.soc_start, i)} → ${M(r.soc_end, i)}`;
  return o`<div class="body">
    <dl>
      ${v(e("detail_plug_start"), I(r.plug_start, i, s))}
      ${v(e("detail_plug_end"), I(r.plug_end, i, s))}
      ${v(e("detail_plug_duration"), E(r.plug_duration_min))}
      ${v(e("detail_charge_duration"), E(r.charge_duration_min))}
      ${r.pause_duration_min ? v(e("detail_pause_duration"), E(r.pause_duration_min)) : d}
      ${v(e("detail_soc"), a)}
      ${v(e("detail_odometer"), Fe(r.odometer_km, i))}
      ${v(e("detail_power_avg"), yt(r.power_avg_kw, i))}
      ${r.location === "home" ? o`${v(
    e("detail_energy_grid"),
    r.energy_grid_kwh === null ? n : w(r.energy_grid_kwh, i)
  )}
          ${v(
    e("detail_energy_solar"),
    r.energy_solar_kwh === null ? n : w(r.energy_solar_kwh, i)
  )}` : d}
      ${r.energy_unallocated_kwh > 0 ? v(e("detail_energy_unallocated"), w(r.energy_unallocated_kwh, i)) : d}
      ${v(e("detail_card"), r.card_label ?? r.card_uid)}
      ${v(e("detail_identification"), e(`identification_${r.identification_source}`))}
      ${v(e("detail_address"), fi(r, e))}
      ${v(e("detail_provider"), r.provider)}
      ${v(e("detail_note"), r.note)}
      ${r.open_fields.length > 0 ? v(
    e("detail_open_fields"),
    r.open_fields.map((c) => di(c, e)).join(", ")
  ) : d}
    </dl>
    ${gi(r, e, t)}
  </div>`;
}
const Ct = x`
  .body {
    padding: 4px 14px 14px;
    background: var(--ev-head-bg);
    border-top: 1px solid var(--ev-line);
  }

  dl {
    display: grid;
    grid-template-columns: minmax(120px, max-content) 1fr;
    gap: 4px 16px;
    margin: 8px 0 0;
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }

  .map {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-left: 6px;
    vertical-align: middle;
    color: var(--ev-accent);
    text-decoration: none;
  }

  .map:hover {
    text-decoration: underline;
  }

  .phases {
    width: 100%;
    margin-top: 12px;
    border-collapse: collapse;
    font-size: 0.9em;
  }

  .phases caption {
    padding-bottom: 4px;
    color: var(--ev-muted);
    text-align: left;
  }

  .phases th,
  .phases td {
    padding: 4px 8px 4px 0;
    text-align: left;
  }

  .phases .num {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
`, At = [
  "soc_start",
  "soc_end",
  "odometer_km",
  "energy_billed_kwh",
  "cost",
  "charge_type",
  "address",
  "note",
  "provider",
  "plug_end",
  "location_conflict"
], mi = {
  soc_start: ["soc_start"],
  soc_end: ["soc_end"],
  odometer_km: ["odometer_km"],
  cost: ["cost"],
  energy_kwh: ["soc_start", "soc_end", "energy_billed_kwh"]
};
function vi(r) {
  const e = /* @__PURE__ */ new Set();
  for (const t of r.open_fields)
    for (const i of mi[t] ?? [])
      e.add(i);
  return At.filter((t) => e.has(t));
}
function lt(r) {
  return r.status === "flagged" || r.identification_conflict;
}
function ct(r) {
  return r.status === "followup_open" || r.open_fields.length > 0;
}
function $i(r) {
  return At.filter((e) => e === "charge_type" ? r.charge_type_source === "heuristic" : e === "plug_end" ? r.plug_end === null : e === "location_conflict" ? r.location_conflict : !0);
}
function k(r, e) {
  return o`<label class="edit-row"><span class="muted">${r}</span>${e}</label>`;
}
function Z(r, e, t, i, s, n) {
  return o`<input
    type="number"
    min=${i}
    max=${s ?? d}
    step=${n}
    .value=${e}
    @input=${(a) => t(r, a.target.value)}
  />`;
}
function ke(r, e, t) {
  return o`<input
    type="text"
    .value=${e}
    @input=${(i) => t(r, i.target.value)}
  />`;
}
function yi(r, e, t, i, s) {
  const n = t[e] ?? "";
  switch (e) {
    case "soc_start":
      return k(s("field_soc_start"), Z(e, n, i, 0, 100, "0.1"));
    case "soc_end":
      return k(s("field_soc_end"), Z(e, n, i, 0, 100, "0.1"));
    case "odometer_km":
      return k(s("field_odometer_km"), Z(e, n, i, 0, void 0, "0.1"));
    case "energy_billed_kwh":
      return k(
        s("field_energy_billed_kwh"),
        Z(e, n, i, 0, void 0, "0.001")
      );
    case "cost":
      return k(s("field_cost"), Z(e, n, i, 0, void 0, "0.01"));
    case "charge_type":
      return r.charge_type_source !== "heuristic" ? d : k(
        s("filter_charge_type"),
        o`<select
          @change=${(a) => i(e, a.target.value)}
        >
          <option value="" .selected=${n === ""}>${s("filter_all")}</option>
          <option value="ac" .selected=${n === "ac"}>${s("charge_type_ac")}</option>
          <option value="dc" .selected=${n === "dc"}>${s("charge_type_dc")}</option>
        </select>`
      );
    case "address":
      return k(s("detail_address"), ke(e, n, i));
    case "note":
      return k(s("detail_note"), ke(e, n, i));
    case "provider":
      return k(s("detail_provider"), ke(e, n, i));
    case "plug_end":
      return r.plug_end !== null ? d : k(
        s("detail_plug_end"),
        o`<input
          type="datetime-local"
          .value=${n}
          @input=${(a) => i(e, a.target.value)}
        />`
      );
    case "location_conflict":
      return r.location_conflict ? o`<label class="edit-row edit-check">
        <input
          type="checkbox"
          .checked=${n === "clear"}
          @change=${(a) => i(e, a.target.checked ? "clear" : "")}
        />
        <span>${s("edit_clear_location_conflict")}</span>
      </label>` : d;
    default:
      return d;
  }
}
function dt(r, e, t, i, s) {
  return o`<div class="edit-fields">
    ${e.map((n) => yi(r, n, t, i, s))}
  </div>`;
}
function Ee(r, e, t, i) {
  return o`<select
    @change=${(s) => t(s.target.value)}
  >
    <option value="" .selected=${e === ""}>${i("edit_select_vehicle")}</option>
    ${r.map(
    (s) => o`<option value=${s.id} .selected=${s.id === e}>
          ${s.name}
        </option>`
  )}
  </select>`;
}
function Tt(r) {
  const e = {};
  return r.soc_start && (e.soc_start = Number(r.soc_start)), r.soc_end && (e.soc_end = Number(r.soc_end)), r.odometer_km && (e.odometer_km = Number(r.odometer_km)), r.energy_billed_kwh && (e.energy_billed_kwh = Number(r.energy_billed_kwh)), r.cost && (e.cost = Number(r.cost)), r.charge_type && (e.charge_type = r.charge_type), r.address && (e.address = r.address), r.note && (e.note = r.note), r.provider && (e.provider = r.provider), r.plug_end && (e.plug_end = new Date(r.plug_end).toISOString()), r.location_conflict === "clear" && (e.location_conflict = !1), e;
}
function ht(r) {
  return Object.keys(Tt(r)).length > 0;
}
const bi = x`
  .edit-form {
    margin: 8px 0;
    padding: 12px 14px;
    background: var(--ev-head-bg);
    border: 1px solid var(--ev-line);
    border-radius: var(--ev-radius);
  }

  .edit-fields {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 8px 16px;
    margin: 8px 0;
  }

  .edit-row {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.9em;
  }

  .edit-row.edit-check {
    flex-direction: row;
    align-items: center;
  }

  .edit-row input,
  .edit-row select {
    padding: 6px 8px;
    background: var(--ev-surface);
    border: 1px solid var(--ev-line);
    border-radius: 8px;
    font: inherit;
    color: inherit;
  }

  .edit-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
  }

  .edit-vehicle {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }

  button.danger {
    border-color: var(--error-color, #db4437);
    color: var(--error-color, #db4437);
  }

  .edit-message {
    font-size: 0.85em;
  }

  .edit-message.error {
    color: var(--error-color, #db4437);
  }
`;
var wi = Object.defineProperty, g = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && wi(e, t, s), s;
};
const xi = 600 * 1e3, Si = 4e3, Ce = "__create__", ki = "M15.41,16.58L10.83,12L15.41,7.42L14,6L8,12L14,18L15.41,16.58Z", Ei = "M8.59,16.58L13.17,12L8.59,7.42L10,6L16,12L10,18L8.59,16.58Z", Ci = [
  { id: "overview", label: "view_overview" },
  { id: "detail", label: "view_detail" },
  { id: "correction", label: "view_correction" },
  { id: "transfer", label: "view_transfer" }
], ut = ["home", "home_no_wallbox", "external"], Ai = ["ac", "dc", "unknown"], Ti = ["complete", "followup_open", "flagged"], Mi = [
  { id: "energy", label: "total_energy" },
  { id: "cost", label: "total_cost" },
  { id: "duration", label: "total_duration" }
];
function _t(r) {
  return o`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d=${r} fill="currentColor"></path>
  </svg>`;
}
const f = class Pe extends b {
  constructor() {
    super(...arguments), this._years = [], this._vehicles = [], this._failed = !1, this._transferEnabled = !1, this._metric = "energy", this._editingId = null, this._editValues = {}, this._vehicleDraft = {}, this._busyId = null, this._editError = {}, this._creating = !1, this._createValues = {}, this._notice = null, this._mergeSelection = [], this._mergeOdometer = {}, this._mergeConfirming = !1, this._mergeBusy = !1, this._mergeFailed = !1, this._mergeRequest = 0, this._started = !1, this._openRequested = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this._timer = window.setInterval(() => this._refresh(), xi), this.hass && this._watchConnection(this.hass);
  }
  disconnectedCallback() {
    window.clearInterval(this._timer), window.clearTimeout(this._noticeTimer), this._connectionUnsub?.(), this._connectionUnsub = void 0, super.disconnectedCallback();
  }
  shouldUpdate(e) {
    return !(e.size === 1 && e.has("hass") && this._state !== void 0);
  }
  willUpdate(e) {
    if (e.has("hass") && this.hass && this._state === void 0) {
      const t = this.initialState;
      this._state = {
        ...jr(/* @__PURE__ */ new Date(), this.hass.config.time_zone),
        ...t,
        filters: { ...ue, ...t?.filters }
      };
    }
    this._sync();
  }
  _sync() {
    const e = this.hass, t = this._state;
    !e || !t || (this._watchConnection(e), this._mergeYear !== t.year && (this._mergeYear = t.year, this._resetMerge()), this._started || (this._started = !0, this._loadShared(e, !1)), this._yearKey !== t.year && (this._yearKey = t.year, this._yearSessions = void 0, this._loadYear(e, t.year, !1)), this._view(t) === "correction" && !this._openRequested && (this._openRequested = !0, this._loadOpenSessions(e, !1)));
  }
  _refresh() {
    const e = this.hass, t = this._state;
    !e || !t || !this._started || this._failed || (this._loadShared(e, !0), this._loadYear(e, t.year, !0), this._view(t) === "correction" && this._loadOpenSessions(e, !0));
  }
  _fail(e, t) {
    console.error("ev_charging: loading data failed", e), t || (this._failed = !0);
  }
  _retry() {
    this._failed = !1, this._started = !1, this._yearKey = void 0, this._openRequested = !1, this.requestUpdate();
  }
  // Once the connection is back, a failed view starts over and every other
  // view loads its data again, the shown one and those cached before.
  _watchConnection(e) {
    this._connectionUnsub || (this._connectionUnsub = ge(e, () => this._onReconnect()));
  }
  _onReconnect() {
    const e = this.hass, t = ir({
      started: this._started,
      failed: this._failed,
      year: this._yearKey,
      open: this._openRequested
    });
    if (t.kind === "retry") {
      this._retry();
      return;
    }
    t.kind === "none" || !e || (this._loadShared(e, !0), t.year !== void 0 && this._loadYear(e, t.year, !0), t.open && this._loadOpenSessions(e, !0));
  }
  async _loadShared(e, t) {
    try {
      this._t = await se(e);
    } catch (i) {
      this._t = F({}), this._fail(i, t);
      return;
    }
    try {
      this._vehicles = await Pr(e);
    } catch (i) {
      this._fail(i, t);
    }
    if (e.user?.is_admin === !0)
      try {
        this._transferEnabled = await Hr(e);
      } catch {
        this._transferEnabled = !1;
      }
  }
  async _loadYear(e, t, i) {
    try {
      const s = await Or(e, t);
      if (this._yearKey === t) {
        this._yearSessions = s.sessions, this._years = s.years;
        const n = ui(this._mergeSelection, s.sessions);
        n.length !== this._mergeSelection.length && (this._mergeSelection = n, this._mergeConfirming = !1, this._checkMerge());
      }
    } catch (s) {
      this._yearKey === t && this._fail(s, i);
    }
  }
  async _loadOpenSessions(e, t) {
    try {
      this._openSessions = await Ur(e);
    } catch (i) {
      this._fail(i, t);
    }
  }
  _setState(e) {
    this._state && (this._state = { ...this._state, ...e }, this.dispatchEvent(new CustomEvent("ev-state-changed", { detail: this._state })));
  }
  _setFilter(e, t) {
    this._state && this._setState({ filters: { ...this._state.filters, [e]: t } });
  }
  _shift(e) {
    this._state && this._setState(Wr(this._state.year, this._state.month, e));
  }
  // The view shown to this user; the correction view only for administrators.
  _view(e) {
    return Lr(e.view, this.hass?.user?.is_admin === !0, this._transferEnabled);
  }
  render() {
    const e = this._state;
    if (!e || !this.hass)
      return d;
    if (this._failed)
      return this._renderError(this._t ?? F({}));
    const t = this._t;
    return t ? this._view(e) === "transfer" ? o`
        <div class="view">
          ${this._renderTabs(t, e)}
          <ev-charging-transfer
            .hass=${this.hass}
            .t=${t}
            @ev-data-replaced=${() => this._retry()}
          ></ev-charging-transfer>
        </div>
      ` : o`
      <div class="view">
        ${this._renderTabs(t, e)}
        ${this._renderFilters(t, e)}
        ${this._renderPeriod(t, e)}
        ${this._view(e) === "overview" ? this._renderOverview(t, e) : this._view(e) === "detail" ? this._renderDetail(t, e) : this._renderCorrection(t, e)}
        <p class="hint muted">${t("multi_day_hint")} ${t("estimate_hint")}</p>
        ${this._notice ? o`<div class="notice" role="status" aria-live="polite">${this._notice}</div>` : d}
      </div>
    ` : o`<div class="spinner" role="progressbar"></div>`;
  }
  _renderError(e) {
    return o`<div class="message">
      <span>${e("load_error")}</span>
      <button class="text" @click=${() => this._retry()}>${e("retry")}</button>
    </div>`;
  }
  _renderTabs(e, t) {
    const i = this._view(t), s = St(this.hass?.user?.is_admin === !0, this._transferEnabled);
    return o`<nav class="tabs">
      ${Ci.filter((n) => s.includes(n.id)).map(
      (n) => o`<button
          class=${G({ tab: !0, active: n.id === i })}
          aria-current=${n.id === i ? "page" : "false"}
          @click=${() => this._setState({ view: n.id })}
        >
          ${e(n.label)}
        </button>`
    )}
    </nav>`;
  }
  _renderPeriod(e, t) {
    const i = this.hass, s = i.locale.language, n = re(/* @__PURE__ */ new Date(), i.config.time_zone), a = ei(this._years, n.year, t.year);
    return o`<div class="period">
      <button class="icon" aria-label=${e("period_previous")} @click=${() => this._shift(-1)}>
        ${_t(ki)}
      </button>
      <select
        aria-label=${e("period_month")}
        @change=${(c) => this._setState({ month: Number(c.target.value) })}
      >
        ${Array.from({ length: 12 }, (c, l) => l + 1).map(
      (c) => o`<option value=${c} .selected=${c === t.month}>
              ${be(c, s, "long")}
            </option>`
    )}
      </select>
      <select
        aria-label=${e("period_year")}
        @change=${(c) => this._setState({ year: Number(c.target.value) })}
      >
        ${a.map(
      (c) => o`<option value=${c} .selected=${c === t.year}>${c}</option>`
    )}
      </select>
      <button class="icon" aria-label=${e("period_next")} @click=${() => this._shift(1)}>
        ${_t(Ei)}
      </button>
    </div>`;
  }
  _renderTiles(e, t) {
    const i = this.hass, s = i.locale.language, n = [
      ["total_energy", w(t.energy_kwh, s, t.energy_is_estimate)],
      ["total_cost", W(t.cost, s, i.config.currency)],
      ["total_duration", E(t.charge_duration_min)],
      ["total_sessions", String(t.count)],
      ["open_followups", String(t.open_followups)]
    ];
    return o`<div class="tiles">
      ${n.map(
      ([a, c]) => o`<div class="tile">
          <span class="tile-label muted">${e(a)}</span>
          <span class="tile-value">${c}</span>
        </div>`
    )}
    </div>`;
  }
  // Sessions of the selected year that pass the filters.
  _filteredYear(e) {
    return Se(this._yearSessions ?? [], e.filters);
  }
  _renderOverview(e, t) {
    if (!this._yearSessions)
      return o`<div class="spinner" role="progressbar"></div>`;
    const i = this._filteredYear(t), s = this.hass.config.time_zone, n = Kr(i, s);
    return o`
      ${this._renderTiles(e, n[t.month - 1])}
      ${this._renderChart(e, t, n)}
      ${this._renderYearSummary(e, t, Zr(i))}
    `;
  }
  _metricValue(e) {
    switch (this._metric) {
      case "cost":
        return e.cost;
      case "duration":
        return e.charge_duration_min;
      default:
        return e.energy_kwh;
    }
  }
  _formatMetric(e) {
    const t = this.hass, i = t.locale.language;
    switch (this._metric) {
      case "cost":
        return it(e.cost, i, t.config.currency);
      case "duration":
        return st(e.charge_duration_min);
      default:
        return rt(e.energy_kwh, i, e.energy_is_estimate);
    }
  }
  _renderChart(e, t, i) {
    const s = this.hass.locale.language, n = Math.max(...i.map((a) => this._metricValue(a)), 0);
    return o`<section class="chart">
      <div class="chart-head">
        <h3>${e("chart_title", { year: t.year })}</h3>
        <label class="metric">
          <span class="muted">${e("chart_metric")}</span>
          <select
            @change=${(a) => {
      this._metric = a.target.value;
    }}
          >
            ${Mi.map(
      (a) => o`<option value=${a.id} .selected=${a.id === this._metric}>
                  ${e(a.label)}
                </option>`
    )}
          </select>
        </label>
      </div>
      <div class="plot">
        ${i.map((a) => {
      const c = n > 0 ? this._metricValue(a) / n * 100 : 0, l = be(a.month, s, "long"), h = a.count === 0 ? y : this._formatMetric(a);
      return o`<button
            class=${G({ bar: !0, selected: a.month === t.month })}
            title=${`${l}: ${h}`}
            aria-label=${`${l}: ${h}`}
            aria-pressed=${a.month === t.month ? "true" : "false"}
            @click=${() => this._setState({ month: a.month })}
          >
            <span class="fill-area"><span class="fill" style=${`height:${c}%`}></span></span>
            <span class="bar-label muted">${be(a.month, s, "short")}</span>
            <span class="bar-value">${h}</span>
          </button>`;
    })}
      </div>
    </section>`;
  }
  _renderYearSummary(e, t, i) {
    const s = this.hass, n = s.locale.language, a = [
      ["scope_total", i.all],
      ["scope_internal", i.internal],
      ["scope_external", i.external]
    ], c = [
      ["total_energy", (l) => rt(l.energy_kwh, n, l.energy_is_estimate)],
      ["total_cost", (l) => it(l.cost, n, s.config.currency)],
      ["total_duration", (l) => st(l.charge_duration_min)],
      ["total_sessions", (l) => String(l.count)]
    ];
    return o`<section class="year-summary">
      <h3>${e("year_summary_title", { year: t.year })}</h3>
      <table>
        <thead>
          <tr>
            <th></th>
            ${a.map(([l]) => o`<th class="num">${e(l)}</th>`)}
          </tr>
        </thead>
        <tbody>
          ${c.map(
      ([l, h]) => o`<tr>
              <th>${e(l)}</th>
              ${a.map(([, p]) => o`<td class="num">${h(p)}</td>`)}
            </tr>`
    )}
        </tbody>
      </table>
    </section>`;
  }
  _renderFilters(e, t) {
    const i = this._yearSessions ?? [], s = t.filters, n = [
      ...Jr(this._vehicles, i),
      { value: xt, label: e("unassigned") }
    ], a = [
      { value: Ve, label: e("filter_no_card") },
      ...Qr(
        this._vehicles.flatMap((c) => c.cards),
        i,
        s.card
      )
    ];
    return o`<div class="filters">
      ${this._renderFilter(e("filter_vehicle"), "vehicle", n, e)}
      ${this._renderFilter(
      e("filter_location"),
      "location",
      ut.map((c) => ({ value: c, label: e(`location_${c}`) })),
      e
    )}
      ${this._renderFilter(
      e("filter_charge_type"),
      "chargeType",
      Ai.map((c) => ({ value: c, label: e(`charge_type_${c}`) })),
      e
    )}
      ${this._renderFilter(e("filter_card"), "card", a, e)}
      ${this._renderFilter(
      e("filter_status"),
      "status",
      Ti.map((c) => ({ value: c, label: e(`status_${c}`) })),
      e
    )}
      ${Xr(s) ? o`<button
            class="text reset"
            @click=${() => this._setState({ filters: { ...ue } })}
          >
            ${e("filter_reset")}
          </button>` : d}
    </div>`;
  }
  _renderDetail(e, t) {
    if (!this._yearSessions)
      return o`<div class="spinner" role="progressbar"></div>`;
    const i = this.hass.config.time_zone, s = Me(this._yearSessions, t.month, i), n = Se(s, t.filters);
    return o`
      <p class="count muted">
        ${e("filter_count", { shown: n.length, total: s.length })}
      </p>
      ${n.length === 0 ? o`<div class="message">
            ${s.length === 0 ? e("no_sessions") : e("no_sessions_filtered")}
          </div>` : this._renderTable(n, e)}
    `;
  }
  // ----------------------------------------------------------- nacherfassung
  _setDraft(e, t, i) {
    this._editValues = { ...this._editValues, [e]: { ...this._editValues[e], [t]: i } };
  }
  _setVehicleDraft(e, t) {
    this._vehicleDraft = { ...this._vehicleDraft, [e]: t };
  }
  static _omit(e, t) {
    const i = { ...e };
    return delete i[t], i;
  }
  async _run(e, t, i) {
    this._busyId = e;
    try {
      await t(), this._editValues = Pe._omit(this._editValues, e), this._editError = Pe._omit(this._editError, e), this._editingId === e && (this._editingId = null), this._showNotice(this._t?.("edit_saved") ?? ""), await i();
    } catch (s) {
      console.error("ev_charging: session correction failed", s), this._editError = { ...this._editError, [e]: this._t?.("edit_error") ?? "error" };
    } finally {
      this._busyId = null;
    }
  }
  // Shows a short confirmation that disappears on its own.
  _showNotice(e) {
    window.clearTimeout(this._noticeTimer), this._notice = e, this._noticeTimer = window.setTimeout(() => {
      this._notice = null;
    }, Si);
  }
  async _saveUpdate(e, t) {
    const i = Tt(this._editValues[e.id] ?? {});
    Object.keys(i).length !== 0 && await this._run(e.id, () => Dr(this.hass, e.id, i), t);
  }
  async _saveVehicle(e, t) {
    const i = this._vehicleDraft[e.id];
    i && await this._run(e.id, () => zr(this.hass, e.id, i), t);
  }
  async _accept(e, t) {
    await this._run(e.id, () => Ir(this.hass, e.id), t);
  }
  async _resolve(e, t) {
    await this._run(e.id, () => Nr(this.hass, e.id), t);
  }
  async _remove(e, t) {
    window.confirm(this._t?.("edit_delete_confirm") ?? "") && (this._editingId = null, await this._run(
      e.id,
      async () => {
        await Rr(this.hass, e.id);
      },
      t
    ));
  }
  // The open follow-ups over all years, independent of the chosen month and
  // the filters, at the top of the correction view.
  _renderFollowup(e, t) {
    const i = this._openSessions;
    return o`<section class="followup-section">
      <h3>${e("view_followup")}</h3>
      ${i ? i.length === 0 ? o`<div class="message">${e("followup_empty")}</div>` : o`<div class="followup-list">
              ${i.map((s) => this._renderFollowupRow(s, e, t))}
            </div>` : o`<div class="spinner" role="progressbar"></div>`}
    </section>`;
  }
  _renderFollowupRow(e, t, i) {
    const s = this.hass, n = s.locale.language, a = s.config.time_zone, c = vi(e), l = this._editValues[e.id] ?? {}, h = this._busyId === e.id, p = this._editError[e.id];
    return o`<div class="followup-row">
      <div class="followup-head">
        <span class=${G({ vehicle: !0, unassigned: e.vehicle_id === null })}
          >${Oe(e, t)}</span
        >
        <span class="muted">${I(e.plug_start, n, a)}</span>
        <span class="chip">${t(`location_${e.location}`)}</span>
        ${e.status === "flagged" ? o`<span class="chip alert">${t("status_flagged")}</span>` : d}
        ${e.identification_conflict ? o`<span class="chip alert">${t("flag_identification_conflict")}</span>` : d}
      </div>
      ${e.open_fields.includes("vehicle_id") ? o`<div class="edit-vehicle">
            ${Ee(
      this._vehicles,
      this._vehicleDraft[e.id] ?? "",
      (u) => this._setVehicleDraft(e.id, u),
      t
    )}
            <button
              class="text"
              ?disabled=${h || !this._vehicleDraft[e.id]}
              @click=${() => this._saveVehicle(e, i)}
            >
              ${t("edit_assign_vehicle")}
            </button>
          </div>` : d}
      ${c.length > 0 ? dt(
      e,
      c,
      l,
      (u, $) => this._setDraft(e.id, u, $),
      t
    ) : d}
      <div class="edit-actions">
        ${c.length > 0 ? o`<button
              class="text"
              ?disabled=${h || !ht(l)}
              @click=${() => this._saveUpdate(e, i)}
            >
              ${t("edit_save")}
            </button>` : d}
        ${lt(e) ? o`<button class="text" ?disabled=${h} @click=${() => this._resolve(e, i)}>
              ${t("edit_resolve_flag")}
            </button>` : d}
        ${ct(e) ? o`<button class="text" ?disabled=${h} @click=${() => this._accept(e, i)}>
              ${t("edit_accept")}
            </button>` : d}
        ${p ? o`<span class="edit-message error">${p}</span>` : d}
      </div>
    </div>`;
  }
  // -------------------------------------------------------------- korrektur
  _toggleEdit(e) {
    this._editingId = this._editingId === e ? null : e;
  }
  _toggleCreate() {
    this._creating = !this._creating, this._creating || (this._createValues = {});
  }
  async _createNew(e) {
    const t = this._createValues;
    if (!t.location || !t.plug_start || !t.plug_end)
      return;
    const i = {
      location: t.location,
      plug_start: new Date(t.plug_start).toISOString(),
      plug_end: new Date(t.plug_end).toISOString()
    };
    t.vehicle_id && (i.vehicle_id = t.vehicle_id), t.soc_start && (i.soc_start = Number(t.soc_start)), t.soc_end && (i.soc_end = Number(t.soc_end)), t.odometer_km && (i.odometer_km = Number(t.odometer_km)), t.energy_billed_kwh && (i.energy_billed_kwh = Number(t.energy_billed_kwh)), t.charge_type && (i.charge_type = t.charge_type), t.cost && (i.cost = Number(t.cost)), t.address && (i.address = t.address), t.note && (i.note = t.note), t.provider && (i.provider = t.provider), await this._run(Ce, () => Fr(this.hass, i), e), this._creating = !1, this._createValues = {};
  }
  _renderCorrection(e, t) {
    if (!this._yearSessions)
      return o`<div class="spinner" role="progressbar"></div>`;
    const i = this.hass.config.time_zone, s = Me(this._yearSessions, t.month, i), n = Se(s, t.filters), a = async () => {
      await Promise.all([
        this._loadOpenSessions(this.hass, !0),
        this._loadYear(this.hass, t.year, !0)
      ]);
    };
    return o`
      ${this._renderFollowup(e, a)}
      <div class="edit-actions">
        <button class="text" @click=${() => this._toggleCreate()}>
          ${e("edit_new_session")}
        </button>
      </div>
      ${this._creating ? this._renderCreateForm(e, a) : d}
      ${this._renderMergeBar(e, a)}
      <p class="count muted">
        ${e("filter_count", { shown: n.length, total: s.length })}
      </p>
      ${n.length === 0 ? o`<div class="message">
            ${s.length === 0 ? e("no_sessions") : e("no_sessions_filtered")}
          </div>` : this._renderCorrectionTable(n, e, a)}
    `;
  }
  _renderCorrectionTable(e, t, i) {
    return o`<div class="correction-table">
      <div class="head" role="row">
        <span>${t("col_date")}</span>
        <span>${t("filter_vehicle")}</span>
        <span>${t("filter_location")}</span>
        <span>${t("filter_charge_type")}</span>
        <span class="num">${t("total_energy")}</span>
        <span class="num">${t("total_cost")}</span>
        <span class="num">${t("total_duration")}</span>
        <span>${t("filter_status")}</span>
      </div>
      ${e.map((s) => this._renderCorrectionRow(s, t, i))}
    </div>`;
  }
  _renderCorrectionRow(e, t, i) {
    const s = this._editingId === e.id, n = this._editError[e.id];
    return o`<div class="correction-item">
      ${this._renderSession(e, t)}
      <div class="edit-actions">
        <label class="merge-select">
          <input
            type="checkbox"
            .checked=${this._mergeSelection.includes(e.id)}
            ?disabled=${this._mergeBusy}
            @change=${() => this._toggleMerge(e.id)}
          />
          ${t("merge_select")}
        </label>
        <button class="text" @click=${() => this._toggleEdit(e.id)}>
          ${t(s ? "edit_cancel" : "edit_edit")}
        </button>
        <button
          class="text danger"
          ?disabled=${this._busyId === e.id}
          @click=${() => this._remove(e, i)}
        >
          ${t("edit_delete")}
        </button>
        ${n ? o`<span class="edit-message error">${n}</span>` : d}
      </div>
      ${s ? this._renderCorrectionForm(e, t, i) : d}
    </div>`;
  }
  _renderCorrectionForm(e, t, i) {
    const s = this._editValues[e.id] ?? {}, n = this._busyId === e.id, a = $i(e), c = this._vehicleDraft[e.id] ?? e.vehicle_id ?? "";
    return o`<div class="edit-form">
      <div class="edit-vehicle">
        ${Ee(
      this._vehicles,
      c,
      (l) => this._setVehicleDraft(e.id, l),
      t
    )}
        <button
          class="text"
          ?disabled=${n || !c || c === e.vehicle_id}
          @click=${() => this._saveVehicle(e, i)}
        >
          ${t("edit_assign_vehicle")}
        </button>
      </div>
      ${dt(
      e,
      a,
      s,
      (l, h) => this._setDraft(e.id, l, h),
      t
    )}
      <div class="edit-actions">
        <button
          class="text"
          ?disabled=${n || !ht(s)}
          @click=${() => this._saveUpdate(e, i)}
        >
          ${t("edit_save")}
        </button>
        ${lt(e) ? o`<button class="text" ?disabled=${n} @click=${() => this._resolve(e, i)}>
              ${t("edit_resolve_flag")}
            </button>` : d}
        ${ct(e) ? o`<button class="text" ?disabled=${n} @click=${() => this._accept(e, i)}>
              ${t("edit_accept")}
            </button>` : d}
      </div>
    </div>`;
  }
  // ------------------------------------------------------------------- merge
  _resetMerge() {
    this._mergeRequest += 1, this._mergeSelection = [], this._mergeOdometer = {}, this._mergeCheck = void 0, this._mergeConfirming = !1, this._mergeFailed = !1;
  }
  _toggleMerge(e) {
    this._mergeSelection = hi(this._mergeSelection, e), this._mergeConfirming = !1, this._checkMerge();
  }
  _setMergeOdometer(e, t) {
    this._mergeOdometer = { ...this._mergeOdometer, [e]: t }, this._mergeConfirming = !1, this._checkMerge();
  }
  _mergeOdometerPayload() {
    const e = ot(this._mergeSelection, this._yearSessions ?? []);
    return _i(e, this._mergeOdometer);
  }
  // Asks the server whether the selection may be merged and what the result
  // would be. Only the answer to the latest request is kept.
  async _checkMerge() {
    const e = ++this._mergeRequest;
    if (this._mergeCheck = void 0, this._mergeFailed = !1, !(this._mergeSelection.length === 0 || !this.hass))
      try {
        const t = await nt(
          this.hass,
          this._mergeSelection,
          this._mergeOdometerPayload(),
          !0
        );
        e === this._mergeRequest && (this._mergeCheck = t);
      } catch (t) {
        console.error("ev_charging: checking the merge failed", t), e === this._mergeRequest && (this._mergeFailed = !0);
      }
  }
  async _confirmMerge(e) {
    this._mergeBusy = !0;
    try {
      await nt(this.hass, this._mergeSelection, this._mergeOdometerPayload(), !1), this._editingId = null, this._resetMerge(), await e();
    } catch (t) {
      console.error("ev_charging: merging failed", t), this._mergeConfirming = !1, this._mergeFailed = !0;
    } finally {
      this._mergeBusy = !1;
    }
  }
  _renderMergeBar(e, t) {
    const i = this._mergeSelection;
    if (i.length === 0)
      return d;
    const s = this.hass, n = s.locale.language, a = s.config.time_zone, c = ot(i, this._yearSessions ?? []), l = this._mergeCheck, h = l && l.violations.length === 0 ? l.session : null, p = this._mergeBusy;
    return o`<div class="edit-form merge">
      <div class="edit-actions">
        <span>${e("merge_selected", { count: i.length })}</span>
        <button
          class="text"
          ?disabled=${p || h === null || this._mergeConfirming}
          @click=${() => {
      this._mergeConfirming = !0;
    }}
        >
          ${e("merge_action")}
        </button>
        <button class="text" ?disabled=${p} @click=${() => this._resetMerge()}>
          ${e("merge_clear")}
        </button>
        ${this._mergeFailed ? o`<span class="edit-message error">${e("merge_error")}</span>` : d}
      </div>
      ${c.length > 0 ? o`<div class="edit-fields">
            ${c.map(
      (u) => o`<label class="edit-row">
                <span class="muted"
                  >${e("merge_odometer_prompt", {
        date: I(u.plug_start, n, a)
      })}</span
                >
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  .value=${this._mergeOdometer[u.id] ?? ""}
                  ?disabled=${p}
                  @input=${($) => this._setMergeOdometer(u.id, $.target.value)}
                />
              </label>`
    )}
          </div>` : d}
      ${l === void 0 && !this._mergeFailed ? o`<p class="muted">${e("merge_checking")}</p>` : d}
      ${l && l.violations.length > 0 ? o`<div class="merge-blocked" role="status">
            <span>${e("merge_blocked")}</span>
            <ul>
              ${l.violations.map(
      (u) => o`<li>${e(`merge_violation_${u}`)}</li>`
    )}
            </ul>
          </div>` : d}
      ${this._mergeConfirming && h !== null ? o`<div class="merge-preview">
            <span class="muted">${e("merge_preview_title")}</span>
            ${this._renderSession(h, e, !0)}
            <p class="merge-warning" role="alert">${e("merge_warning")}</p>
            <div class="edit-actions">
              <button
                class="text danger"
                ?disabled=${p}
                @click=${() => this._confirmMerge(t)}
              >
                ${e("merge_confirm")}
              </button>
              <button
                class="text"
                ?disabled=${p}
                @click=${() => {
      this._mergeConfirming = !1;
    }}
              >
                ${e("merge_cancel")}
              </button>
            </div>
          </div>` : d}
    </div>`;
  }
  _renderCreateForm(e, t) {
    const i = this._createValues, s = (l, h) => {
      this._createValues = { ...this._createValues, [l]: h };
    }, n = this._busyId === Ce, a = this._editError[Ce], c = !!(i.location && i.plug_start && i.plug_end);
    return o`<div class="edit-form">
      <div class="edit-fields">
        <label class="edit-row">
          <span class="muted">${e("filter_location")}</span>
          <select @change=${(l) => s("location", l.target.value)}>
            <option value="" .selected=${!i.location}>${e("filter_all")}</option>
            ${ut.map(
      (l) => o`<option value=${l} .selected=${i.location === l}>
                  ${e(`location_${l}`)}
                </option>`
    )}
          </select>
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_plug_start")}</span>
          <input
            type="datetime-local"
            .value=${i.plug_start ?? ""}
            @input=${(l) => s("plug_start", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_plug_end")}</span>
          <input
            type="datetime-local"
            .value=${i.plug_end ?? ""}
            @input=${(l) => s("plug_end", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("filter_vehicle")}</span>
          ${Ee(
      this._vehicles,
      i.vehicle_id ?? "",
      (l) => s("vehicle_id", l),
      e
    )}
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_soc_start")}</span>
          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            .value=${i.soc_start ?? ""}
            @input=${(l) => s("soc_start", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_soc_end")}</span>
          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            .value=${i.soc_end ?? ""}
            @input=${(l) => s("soc_end", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_odometer_km")}</span>
          <input
            type="number"
            min="0"
            step="0.1"
            .value=${i.odometer_km ?? ""}
            @input=${(l) => s("odometer_km", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_energy_billed_kwh")}</span>
          <input
            type="number"
            min="0"
            step="0.001"
            .value=${i.energy_billed_kwh ?? ""}
            @input=${(l) => s("energy_billed_kwh", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("filter_charge_type")}</span>
          <select
            @change=${(l) => s("charge_type", l.target.value)}
          >
            <option value="" .selected=${!i.charge_type}>${e("filter_all")}</option>
            <option value="ac" .selected=${i.charge_type === "ac"}>${e("charge_type_ac")}</option>
            <option value="dc" .selected=${i.charge_type === "dc"}>${e("charge_type_dc")}</option>
          </select>
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_cost")}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            .value=${i.cost ?? ""}
            @input=${(l) => s("cost", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_address")}</span>
          <input
            type="text"
            .value=${i.address ?? ""}
            @input=${(l) => s("address", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_provider")}</span>
          <input
            type="text"
            .value=${i.provider ?? ""}
            @input=${(l) => s("provider", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_note")}</span>
          <input
            type="text"
            .value=${i.note ?? ""}
            @input=${(l) => s("note", l.target.value)}
          />
        </label>
      </div>
      <div class="edit-actions">
        <button class="text" ?disabled=${n || !c} @click=${() => this._createNew(t)}>
          ${e("edit_create")}
        </button>
        ${a ? o`<span class="edit-message error">${a}</span>` : d}
      </div>
    </div>`;
  }
  _renderFilter(e, t, i, s) {
    const n = this._state.filters[t];
    return o`<label class="filter">
      <span class="muted">${e}</span>
      <select
        @change=${(a) => this._setFilter(t, a.target.value)}
      >
        <option value="" .selected=${n === ""}>${s("filter_all")}</option>
        ${i.map(
      (a) => o`<option value=${a.value} .selected=${a.value === n}>
              ${a.label}
            </option>`
    )}
      </select>
    </label>`;
  }
  _renderTable(e, t) {
    return o`<div class="table" role="table">
      <div class="head" role="row">
        <span>${t("col_date")}</span>
        <span>${t("filter_vehicle")}</span>
        <span>${t("filter_location")}</span>
        <span>${t("filter_charge_type")}</span>
        <span class="num">${t("total_energy")}</span>
        <span class="num">${t("total_cost")}</span>
        <span class="num">${t("total_duration")}</span>
        <span>${t("filter_status")}</span>
      </div>
      ${e.map((i) => this._renderSession(i, t))}
    </div>`;
  }
  _renderSession(e, t, i = !1) {
    const s = this.hass, n = s.locale.language, a = s.config.time_zone, c = e.vehicle_id === null;
    return o`<details class="session" ?open=${i}>
      <summary>
        <span class="c-date">${I(e.plug_start, n, a)}</span>
        <span class=${G({ "c-vehicle": !0, vehicle: !0, unassigned: c })}
          >${Oe(e, t)}</span
        >
        <span class="c-location"><span class="chip">${t(`location_${e.location}`)}</span></span>
        <span class="c-type"><span class="chip">${t(`charge_type_${e.charge_type}`)}</span></span>
        <span class="c-energy num"
          >${w(e.energy_kwh, n, e.energy_is_estimate)}</span
        >
        <span class="c-cost num">${W(e.cost, n, s.config.currency)}</span>
        <span class="c-duration num">${E(e.charge_duration_min)}</span>
        <span class="c-status">
          ${e.status === "complete" ? d : o`<span class="chip warn">${t(`status_${e.status}`)}</span>`}
          ${e.location_conflict ? o`<span class="chip alert">${t("flag_location_conflict")}</span>` : d}
          ${e.identification_conflict ? o`<span class="chip alert">${t("flag_identification_conflict")}</span>` : d}
          ${e.energy_unallocated_kwh > 0 ? o`<span class="chip warn">${t("flag_unallocated_energy")}</span>` : d}
        </span>
      </summary>
      ${Et(e, t, s)}
    </details>`;
  }
  static {
    this.styles = [
      C,
      Ct,
      bi,
      x`
      :host {
        display: block;
        --ev-columns: minmax(150px, 1.3fr) minmax(120px, 1.2fr) minmax(140px, 1.2fr) 56px
          minmax(110px, 0.9fr) minmax(90px, 0.7fr) minmax(80px, 0.6fr) minmax(110px, 1fr);
      }

      .view {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .num {
        text-align: right;
        font-variant-numeric: tabular-nums;
      }

      .notice {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10;
        padding: 10px 18px;
        border-radius: 4px;
        background: var(--primary-text-color);
        color: var(--card-background-color, #fff);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      }

      .tabs {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        border-bottom: 1px solid var(--ev-line);
      }

      .tab {
        padding: 10px 16px;
        background: transparent;
        border: none;
        border-bottom: 2px solid transparent;
        color: var(--ev-muted);
        cursor: pointer;
      }

      .tab.active {
        border-bottom-color: var(--ev-accent);
        color: var(--primary-text-color);
      }

      .period {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      button.icon {
        display: inline-flex;
        padding: 4px;
        background: transparent;
        border: none;
        border-radius: 50%;
        cursor: pointer;
      }

      .tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
      }

      .tile {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 12px 14px;
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
      }

      .tile-value {
        font-size: 1.4em;
        font-weight: 500;
      }

      .chart-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }

      .chart h3,
      .year-summary h3 {
        margin: 0;
        font-size: 1em;
        font-weight: 500;
      }

      .metric {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }

      .plot {
        display: flex;
        gap: 4px;
        margin-top: 12px;
      }

      .bar {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        min-width: 0;
        padding: 0;
        background: transparent;
        border: none;
        cursor: pointer;
      }

      .fill-area {
        height: 170px;
        display: flex;
        align-items: flex-end;
      }

      .fill {
        display: block;
        width: 100%;
        min-height: 2px;
        background: var(--ev-line);
        border-radius: 4px 4px 0 0;
      }

      .bar.selected .fill,
      .bar:hover .fill {
        background: var(--ev-accent);
      }

      .bar-label {
        padding-top: 4px;
        font-size: 0.75em;
      }

      .bar-value {
        padding-top: 2px;
        font-size: 0.75em;
        font-variant-numeric: tabular-nums;
        overflow-wrap: anywhere;
      }

      .bar.selected .bar-value {
        font-weight: 500;
      }

      .year-summary {
        display: flex;
        flex-direction: column;
        gap: 0;
        margin-top: 24px;
      }

      .year-summary h3 {
        margin-bottom: 2px;
      }

      .year-summary table {
        width: 100%;
        border-collapse: collapse;
      }

      .year-summary th,
      .year-summary td {
        padding: 8px 12px;
        white-space: nowrap;
        border-bottom: 1px solid var(--ev-line);
        text-align: left;
        font-weight: 400;
      }

      .year-summary thead th {
        padding-top: 2px;
        color: var(--ev-muted);
        font-size: 0.85em;
      }

      .year-summary tbody th {
        color: var(--ev-muted);
      }

      .year-summary .num {
        text-align: right;
      }

      .filters {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        align-items: end;
        gap: 12px;
      }

      .filter {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
        font-size: 0.85em;
      }

      .filter select {
        width: 100%;
      }

      .count {
        margin: 0;
      }

      .table {
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
        overflow: hidden;
      }

      .head,
      summary {
        display: grid;
        grid-template-columns: var(--ev-columns);
        column-gap: 16px;
        align-items: center;
        padding: 10px 44px 10px 14px;
      }

      .head {
        background: var(--ev-head-bg);
        border-bottom: 1px solid var(--ev-line);
        color: var(--ev-muted);
        font-size: 0.85em;
        font-weight: 500;
        text-transform: none;
      }

      .session + .session {
        border-top: 1px solid var(--ev-line);
      }

      summary {
        position: relative;
        cursor: pointer;
        list-style: none;
      }

      summary::-webkit-details-marker {
        display: none;
      }

      summary::after {
        content: "";
        position: absolute;
        top: 50%;
        right: 18px;
        width: 7px;
        height: 7px;
        margin-top: -6px;
        border-right: 2px solid var(--ev-muted);
        border-bottom: 2px solid var(--ev-muted);
        transform: rotate(45deg);
      }

      details[open] > summary::after {
        margin-top: -2px;
        transform: rotate(-135deg);
      }

      .c-status {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .head span:last-child,
      .c-status {
        padding-left: 8px;
      }

      .c-location .chip {
        white-space: normal;
      }

      .c-type .chip {
        background: color-mix(in srgb, var(--primary-text-color) 12%, transparent);
      }

      .hint {
        margin: 0;
        font-size: 0.85em;
      }

      .followup-section {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-bottom: 16px;
        margin-bottom: 16px;
        border-bottom: 1px solid var(--ev-line);
      }

      .followup-section h3 {
        margin: 0;
        font-size: 1em;
        font-weight: 500;
      }

      .followup-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .followup-row {
        padding: 12px 14px;
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
      }

      .followup-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px 12px;
      }

      .followup-head .vehicle {
        font-weight: 500;
      }

      .correction-table .head {
        margin-bottom: 12px;
        border-radius: var(--ev-radius) var(--ev-radius) 0 0;
      }

      .correction-item {
        margin-bottom: 12px;
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
        overflow: hidden;
      }

      .correction-item .edit-actions,
      .correction-item .edit-form {
        margin: 0;
        padding: 10px 14px;
      }

      .correction-item .edit-form {
        border: none;
        border-top: 1px solid var(--ev-line);
        border-radius: 0;
      }

      .merge-select {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-right: auto;
      }

      .merge-blocked ul {
        margin: 4px 0 0;
        padding-left: 20px;
      }

      .merge-blocked,
      .merge-warning {
        color: var(--error-color, #db4437);
      }

      .merge-preview {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .merge-preview details {
        border: 1px solid var(--ev-line);
        border-radius: var(--ev-radius);
        overflow: hidden;
      }

      @media (max-width: 800px) {
        .head {
          display: none;
        }

        summary {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px 12px;
        }

        .c-date {
          grid-column: 1 / 3;
          font-weight: 500;
        }

        .c-vehicle {
          text-align: right;
        }

        .c-energy,
        .c-cost,
        .c-duration {
          order: 1;
        }

        .c-location,
        .c-type,
        .c-status {
          order: 2;
        }

        .c-energy {
          text-align: left;
        }

        .c-duration {
          text-align: right;
        }

        .c-cost {
          text-align: center;
        }

        .c-type {
          text-align: center;
        }

        .c-status {
          justify-content: flex-end;
          padding-left: 0;
        }

        .year-summary th,
        .year-summary td {
          padding: 8px 6px;
          font-size: 0.9em;
        }

        .bar-value {
          writing-mode: vertical-rl;
          transform: rotate(180deg);
          align-self: center;
          padding-top: 6px;
        }
      }
    `
    ];
  }
};
g([
  m({ attribute: !1 })
], f.prototype, "hass");
g([
  m({ attribute: !1 })
], f.prototype, "initialState");
g([
  _()
], f.prototype, "_state");
g([
  _()
], f.prototype, "_t");
g([
  _()
], f.prototype, "_yearSessions");
g([
  _()
], f.prototype, "_years");
g([
  _()
], f.prototype, "_vehicles");
g([
  _()
], f.prototype, "_failed");
g([
  _()
], f.prototype, "_transferEnabled");
g([
  _()
], f.prototype, "_metric");
g([
  _()
], f.prototype, "_openSessions");
g([
  _()
], f.prototype, "_editingId");
g([
  _()
], f.prototype, "_editValues");
g([
  _()
], f.prototype, "_vehicleDraft");
g([
  _()
], f.prototype, "_busyId");
g([
  _()
], f.prototype, "_editError");
g([
  _()
], f.prototype, "_creating");
g([
  _()
], f.prototype, "_createValues");
g([
  _()
], f.prototype, "_notice");
g([
  _()
], f.prototype, "_mergeSelection");
g([
  _()
], f.prototype, "_mergeOdometer");
g([
  _()
], f.prototype, "_mergeCheck");
g([
  _()
], f.prototype, "_mergeConfirming");
g([
  _()
], f.prototype, "_mergeBusy");
g([
  _()
], f.prototype, "_mergeFailed");
let Oi = f;
var Pi = Object.defineProperty, me = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && Pi(e, t, s), s;
};
const Ui = "M3,6H21V8H3V6M3,11H21V13H3V11M3,16H21V18H3V16Z";
class ae extends b {
  constructor() {
    super(...arguments), this.narrow = !1;
  }
  willUpdate() {
    this._initialState === void 0 && (this._initialState = qr(this.route?.path ?? "", window.location.search));
  }
  _toggleMenu() {
    this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: !0, composed: !0 }));
  }
  _onStateChanged(e) {
    const t = this.route?.prefix ?? `/${this.panel?.url_path ?? ""}`;
    window.history.replaceState(window.history.state, "", `${t}${Br(e.detail)}`);
  }
  render() {
    return o`
      <header>
        ${this.narrow ? o`<button class="menu" @click=${() => this._toggleMenu()}>
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <path d=${Ui} fill="currentColor"></path>
              </svg>
            </button>` : d}
        <h1>${this.panel?.title ?? ""}</h1>
      </header>
      <main>
        <ev-charging-panel-view
          .hass=${this.hass}
          .initialState=${this._initialState}
          @ev-state-changed=${this._onStateChanged}
        ></ev-charging-panel-view>
      </main>
    `;
  }
  static {
    this.styles = [
      C,
      x`
      :host {
        display: block;
        height: 100%;
        overflow-y: auto;
        background: var(--primary-background-color);
      }

      header {
        position: sticky;
        top: 0;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 8px;
        height: 56px;
        padding: 0 16px;
        background: var(--app-header-background-color, var(--primary-color));
        color: var(--app-header-text-color, #fff);
      }

      h1 {
        margin: 0;
        font-size: 1.25em;
        font-weight: 400;
      }

      button.menu {
        display: inline-flex;
        padding: 8px;
        margin-left: -8px;
        background: transparent;
        border: none;
        border-radius: 50%;
        color: inherit;
        cursor: pointer;
      }

      main {
        max-width: 1200px;
        margin: 0 auto;
        padding: 16px;
      }
    `
    ];
  }
}
me([
  m({ attribute: !1 })
], ae.prototype, "hass");
me([
  m({ type: Boolean })
], ae.prototype, "narrow");
me([
  m({ attribute: !1 })
], ae.prototype, "route");
me([
  m({ attribute: !1 })
], ae.prototype, "panel");
var Di = Object.defineProperty, Mt = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && Di(e, t, s), s;
};
class Le extends b {
  constructor() {
    super(...arguments), this.isPanel = !1;
  }
  setConfig(e) {
  }
  getCardSize() {
    return 8;
  }
  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }
  static getStubConfig() {
    return {};
  }
  render() {
    return o`<div class="card">
      <ev-charging-panel-view .hass=${this.hass}></ev-charging-panel-view>
    </div>`;
  }
  static {
    this.styles = [
      C,
      x`
      :host {
        display: block;
        background: var(--ha-card-background, var(--card-background-color, #fff));
        border: var(--ha-card-border-width, 1px) solid
          var(--ha-card-border-color, var(--divider-color, transparent));
        border-radius: var(--ha-card-border-radius, 12px);
        box-shadow: var(--ha-card-box-shadow, none);
      }

      :host([is-panel]) {
        height: 100%;
        overflow-y: auto;
        border: none;
        border-radius: 0;
      }

      .card {
        padding: 16px;
      }
    `
    ];
  }
}
Mt([
  m({ attribute: !1 })
], Le.prototype, "hass");
Mt([
  m({ type: Boolean, reflect: !0, attribute: "is-panel" })
], Le.prototype, "isPanel");
var Ri = Object.defineProperty, je = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && Ri(e, t, s), s;
};
class ve extends b {
  constructor() {
    super(...arguments), this.sessions = [];
  }
  render() {
    const e = this.t;
    return !e || !this.hass ? d : o`<ul>
      ${this.sessions.map((t) => this._renderSession(t, e))}
    </ul>`;
  }
  _renderSession(e, t) {
    const i = this.hass, s = i.locale.language, n = e.soc_start !== null && e.soc_end !== null ? `${M(e.soc_start, s)} → ${M(e.soc_end, s)}` : d;
    return o`<li>
      <details>
        <summary>
          <div class="line">
            <span class=${G({ vehicle: !0, unassigned: e.vehicle_id === null })}
              >${Oe(e, t)}</span
            >
            <span class="muted"
              >${I(e.plug_start, s, i.config.time_zone)}</span
            >
          </div>
          <div class="line">
            <span>
              ${w(e.energy_kwh, s, e.energy_is_estimate)} ·
              ${W(e.cost, s, i.config.currency)} ·
              ${E(e.charge_duration_min)}
            </span>
            <span class="muted">${n}</span>
          </div>
          <div class="line">
            <span class="chips">
              <span class="chip">${t(`location_${e.location}`)}</span>
              ${e.status === "complete" ? d : o`<span class="chip warn">${t(`status_${e.status}`)}</span>`}
            </span>
          </div>
        </summary>
        ${Et(e, t, i)}
      </details>
    </li>`;
  }
  static {
    this.styles = [
      C,
      Ct,
      x`
      :host {
        display: block;
      }

      ul {
        display: flex;
        flex-direction: column;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      li + li {
        border-top: 1px solid var(--ev-line);
      }

      summary {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 10px 28px 10px 0;
        cursor: pointer;
        list-style: none;
      }

      summary::-webkit-details-marker {
        display: none;
      }

      summary::after {
        content: "";
        position: absolute;
        top: 50%;
        right: 6px;
        width: 7px;
        height: 7px;
        margin-top: -6px;
        border-right: 2px solid var(--ev-muted);
        border-bottom: 2px solid var(--ev-muted);
        transform: rotate(45deg);
      }

      details[open] > summary::after {
        margin-top: -2px;
        transform: rotate(-135deg);
      }

      .line {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 4px 12px;
      }

      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .vehicle {
        font-weight: 500;
      }

      .body {
        margin-bottom: 10px;
        border-radius: var(--ev-radius);
      }
    `
    ];
  }
}
je([
  m({ attribute: !1 })
], ve.prototype, "hass");
je([
  m({ attribute: !1 })
], ve.prototype, "t");
je([
  m({ attribute: !1 })
], ve.prototype, "sessions");
var Ii = Object.defineProperty, U = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && Ii(e, t, s), s;
};
const L = 3, We = 20, Ni = 600 * 1e3;
function Ot(r) {
  return Number.isInteger(r) && r >= 1 && r <= We;
}
class q extends b {
  constructor() {
    super(...arguments), this._config = {}, this._failed = !1, this._started = !1;
  }
  setConfig(e) {
    if (!Ot(e.count ?? L))
      throw new Error(`count must be a whole number from 1 to ${We}`);
    this._config = e, this._started && this.hass && this._load(this.hass, !0);
  }
  getCardSize() {
    return 1 + (this._config.count ?? L) * 2;
  }
  static getStubConfig() {
    return { count: L };
  }
  static getConfigElement() {
    return document.createElement("ev-charging-recent-card-editor");
  }
  connectedCallback() {
    super.connectedCallback(), this._timer = window.setInterval(() => {
      this.hass && this._started && !this._failed && this._load(this.hass, !0);
    }, Ni), this.hass && this._watchConnection(this.hass);
  }
  disconnectedCallback() {
    window.clearInterval(this._timer), this._connectionUnsub?.(), this._connectionUnsub = void 0, super.disconnectedCallback();
  }
  // Home Assistant sets hass on every state change; only the first one loads.
  shouldUpdate(e) {
    return !(e.size === 1 && e.has("hass") && this._started);
  }
  willUpdate(e) {
    e.has("hass") && this.hass && !this._started && (this._started = !0, this._start(this.hass), this._watchConnection(this.hass));
  }
  // A load that raced a reconnect leaves the card failed; retry once the
  // connection is back instead of waiting only for a manual click.
  _watchConnection(e) {
    this._connectionUnsub || (this._connectionUnsub = ge(e, () => {
      this._failed && this._retry();
    }));
  }
  async _start(e) {
    try {
      this._t = await se(e);
    } catch (t) {
      console.error("ev_charging: loading translations failed", t), this._t = F({}), this._failed = !0;
      return;
    }
    await this._load(e, !1);
  }
  async _load(e, t) {
    try {
      this._sessions = await wt(e, { limit: this._config.count ?? L }), this._failed = !1;
    } catch (i) {
      console.error("ev_charging: loading sessions failed", i), t || (this._failed = !0);
    }
  }
  _retry() {
    this.hass && (this._failed = !1, this._started = !1, this.requestUpdate());
  }
  render() {
    const e = this._t;
    return !e || !this.hass ? o`<div class="spinner" role="progressbar"></div>` : this._failed ? o`<div class="message">
        <span>${e("load_error")}</span>
        <button class="text" @click=${() => this._retry()}>${e("retry")}</button>
      </div>` : o`
      <h2>${this._config.title ?? e("recent_title")}</h2>
      ${this._sessions === void 0 ? o`<div class="spinner" role="progressbar"></div>` : this._sessions.length === 0 ? o`<div class="message">${e("no_sessions")}</div>` : o`<ev-charging-session-list
              .hass=${this.hass}
              .t=${e}
              .sessions=${this._sessions}
            ></ev-charging-session-list>`}
    `;
  }
  static {
    this.styles = [
      C,
      x`
      :host {
        display: block;
        padding: 16px;
        background: var(--ha-card-background, var(--card-background-color, #fff));
        border: var(--ha-card-border-width, 1px) solid
          var(--ha-card-border-color, var(--divider-color, transparent));
        border-radius: var(--ha-card-border-radius, 12px);
        box-shadow: var(--ha-card-box-shadow, none);
      }

      h2 {
        margin: 0 0 8px;
        font-size: 1.1em;
        font-weight: 500;
      }
    `
    ];
  }
}
U([
  m({ attribute: !1 })
], q.prototype, "hass");
U([
  _()
], q.prototype, "_config");
U([
  _()
], q.prototype, "_t");
U([
  _()
], q.prototype, "_sessions");
U([
  _()
], q.prototype, "_failed");
class $e extends b {
  constructor() {
    super(...arguments), this._config = {}, this._started = !1;
  }
  setConfig(e) {
    this._config = e;
  }
  willUpdate(e) {
    e.has("hass") && this.hass && !this._started && (this._started = !0, se(this.hass).then(
      (t) => this._t = t,
      () => this._t = F({})
    ));
  }
  _changed(e) {
    const t = Number(e.target.value);
    if (!Ot(t)) {
      e.target.value = String(this._config.count ?? L);
      return;
    }
    this._config = { ...this._config, count: t }, this.dispatchEvent(
      new CustomEvent("config-changed", {
        detail: { config: this._config },
        bubbles: !0,
        composed: !0
      })
    );
  }
  render() {
    const e = this._t;
    return e ? o`<label>
      <span>${e("card_count")}</span>
      <input
        type="number"
        min="1"
        max=${We}
        step="1"
        .value=${String(this._config.count ?? L)}
        @change=${(t) => this._changed(t)}
      />
    </label>` : o``;
  }
  static {
    this.styles = [
      C,
      x`
      label {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      input {
        width: 80px;
        padding: 6px 8px;
        font: inherit;
        color: inherit;
        background: var(--ev-surface);
        border: 1px solid var(--ev-line);
        border-radius: 8px;
      }
    `
    ];
  }
}
U([
  m({ attribute: !1 })
], $e.prototype, "hass");
U([
  _()
], $e.prototype, "_config");
U([
  _()
], $e.prototype, "_t");
const zi = 35e5;
function Fi(r) {
  return r > zi;
}
function pt(r) {
  return String(r).padStart(2, "0");
}
function Hi(r) {
  return `ev-charging-export-${r.getFullYear()}-${pt(r.getMonth() + 1)}-${pt(r.getDate())}.json`;
}
function Vi(r) {
  return JSON.stringify(r);
}
function Li(r) {
  try {
    const e = JSON.parse(r);
    if (typeof e == "object" && e !== null && !Array.isArray(e))
      return { ok: !0, data: e };
  } catch {
  }
  return { ok: !1 };
}
const ji = {
  transfer_disabled: "transfer_error_disabled",
  transfer_not_loaded: "transfer_error_not_loaded",
  transfer_too_large: "transfer_error_too_large",
  transfer_invalid_format: "transfer_error_invalid_format",
  transfer_newer_schema: "transfer_error_newer_schema",
  transfer_invalid_content: "transfer_error_invalid_content",
  transfer_duplicate_id: "transfer_error_duplicate_id",
  transfer_session_running: "transfer_error_session_running",
  transfer_failed: "transfer_error_failed"
};
function Ae(r) {
  const e = r?.code;
  return typeof e == "string" && ji[e] || "transfer_error_unknown";
}
var Wi = Object.defineProperty, Y = (r, e, t, i) => {
  for (var s = void 0, n = r.length - 1, a; n >= 0; n--)
    (a = r[n]) && (s = a(e, t, s) || s);
  return s && Wi(e, t, s), s;
};
class H extends b {
  constructor() {
    super(...arguments), this._busy = !1, this._error = null, this._done = null, this._summary = null, this._pending = null;
  }
  static {
    this.styles = [
      C,
      x`
      section {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 10px;
        padding: 16px 0;
        border-bottom: 1px solid var(--ev-line);
      }
      h3 {
        margin: 0;
        font-size: 1.1em;
      }
      p {
        margin: 0;
      }
      .notice {
        padding: 10px 12px;
        border-left: 4px solid var(--warning-color, #ff9800);
        background: color-mix(in srgb, var(--warning-color, #ff9800) 12%, transparent);
        border-radius: 4px;
      }
      .error {
        color: var(--error-color, #db4437);
      }
      ul {
        margin: 0;
        padding-left: 20px;
      }
      .actions {
        display: flex;
        gap: 8px;
      }
      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
    `
    ];
  }
  render() {
    const e = this.t;
    return e ? o`
      <section>
        <h3>${e("transfer_export_heading")}</h3>
        <p class="notice">${e("transfer_export_notice")}</p>
        <button class="text" ?disabled=${this._busy} @click=${() => void this._export()}>
          ${e("transfer_export_button")}
        </button>
      </section>
      <section>
        <h3>${e("transfer_import_heading")}</h3>
        <p class="muted">${e("transfer_import_hint")}</p>
        <input
          type="file"
          accept="application/json,.json"
          ?disabled=${this._busy}
          @change=${(t) => void this._choose(t)}
        />
        ${this._summary ? this._renderSummary(e, this._summary) : d}
      </section>
      ${this._error ? o`<p class="error" role="alert">${e(this._error)}</p>` : d}
      ${this._done ? o`<p role="status" aria-live="polite">${e(this._done)}</p>` : d}
    ` : d;
  }
  _renderSummary(e, t) {
    return o`
      <h3>${e("transfer_summary_heading")}</h3>
      <ul>
        <li>${e("transfer_summary_wallboxes", { count: t.wallboxes })}</li>
        <li>${e("transfer_summary_vehicles", { count: t.vehicles })}</li>
        <li>${e("transfer_summary_sessions", { count: t.sessions })}</li>
        ${t.sessions_by_year.map(
      (i) => o`<li>${e("transfer_summary_year", { year: i.year, count: i.count })}</li>`
    )}
      </ul>
      <p class="notice">${e("transfer_summary_replace", { count: t.replaced_sessions })}</p>
      ${t.unresolved_roles > 0 ? o`<p class="notice">
            ${e("transfer_summary_unresolved", { count: t.unresolved_roles })}
          </p>` : d}
      <div class="actions">
        <button class="text" ?disabled=${this._busy} @click=${() => void this._confirm()}>
          ${e("transfer_confirm_button")}
        </button>
        <button class="text" ?disabled=${this._busy} @click=${() => this._cancel()}>
          ${e("transfer_cancel_button")}
        </button>
      </div>
    `;
  }
  _reset() {
    this._error = null, this._done = null, this._summary = null, this._pending = null;
  }
  async _export() {
    const e = this.hass;
    if (!(!e || this._busy)) {
      this._reset(), this._busy = !0;
      try {
        const t = await Vr(e), i = new Blob([Vi(t)], { type: "application/json" }), s = URL.createObjectURL(i), n = document.createElement("a");
        n.href = s, n.download = Hi(/* @__PURE__ */ new Date()), document.body.appendChild(n), n.click(), n.remove(), window.setTimeout(() => URL.revokeObjectURL(s), 0), this._done = "transfer_export_done";
      } catch (t) {
        this._error = Ae(t);
      } finally {
        this._busy = !1;
      }
    }
  }
  // Reads the chosen file and asks the server what importing it would do.
  async _choose(e) {
    const t = e.target, i = t.files?.[0], s = this.hass;
    if (this._reset(), !(!i || !s)) {
      if (Fi(i.size)) {
        this._error = "transfer_error_too_large", t.value = "";
        return;
      }
      this._busy = !0;
      try {
        const n = Li(await i.text());
        if (!n.ok) {
          this._error = "transfer_error_invalid_format";
          return;
        }
        this._summary = await at(s, n.data, !1), this._pending = n.data;
      } catch (n) {
        this._error = Ae(n);
      } finally {
        this._busy = !1, t.value = "";
      }
    }
  }
  async _confirm() {
    const e = this.hass, t = this._pending;
    if (!(!e || !t || this._busy)) {
      this._busy = !0, this._error = null;
      try {
        await at(e, t, !0), this._summary = null, this._pending = null, this._done = "transfer_import_done", this.dispatchEvent(new CustomEvent("ev-data-replaced", { bubbles: !0, composed: !0 }));
      } catch (i) {
        this._error = Ae(i);
      } finally {
        this._busy = !1;
      }
    }
  }
  _cancel() {
    this._reset();
  }
}
Y([
  m({ attribute: !1 })
], H.prototype, "hass");
Y([
  m({ attribute: !1 })
], H.prototype, "t");
Y([
  _()
], H.prototype, "_busy");
Y([
  _()
], H.prototype, "_error");
Y([
  _()
], H.prototype, "_done");
Y([
  _()
], H.prototype, "_summary");
function Bi(r, e) {
  let t = !0;
  for (const [i, s] of e)
    if (!r.get(i)) {
      try {
        r.define(i, s);
      } catch {
      }
      r.get(i) || (t = !1);
    }
  return t;
}
function qi(r, e = {}) {
  const t = e.registry ?? (() => window.customElements);
  let i = !1;
  const s = () => {
    !Bi(t(), r) && !i && (i = !0, e.onIncomplete?.());
  };
  s();
  const n = setInterval(s, e.intervalMs ?? 2e3);
  return () => clearInterval(n);
}
qi(
  [
    ["ev-charging-panel-view", Oi],
    ["ev-charging-session-list", ve],
    ["ev-charging-transfer", H],
    ["ev-charging-panel", ae],
    ["ev-charging-panel-card", Le],
    ["ev-charging-recent-card", q],
    ["ev-charging-recent-card-editor", $e],
    ["ev-charging-live-card", A],
    ["ev-charging-month-card", B]
  ],
  {
    onIncomplete: () => console.warn("ev_charging: the element registry of this page refuses the cards")
  }
);
const _e = window;
_e.customCards = _e.customCards ?? [];
for (const r of [
  "ev-charging-panel-card",
  "ev-charging-recent-card",
  "ev-charging-live-card",
  "ev-charging-month-card"
])
  _e.customCards.some((e) => e.type === r) || _e.customCards.push({ type: r, name: r });
