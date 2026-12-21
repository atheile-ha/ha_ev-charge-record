/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const ae = globalThis, Me = ae.ShadowRoot && (ae.ShadyCSS === void 0 || ae.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, Pe = Symbol(), Le = /* @__PURE__ */ new WeakMap();
let dt = class {
  constructor(e, t, r) {
    if (this._$cssResult$ = !0, r !== Pe) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = e, this.t = t;
  }
  get styleSheet() {
    let e = this.o;
    const t = this.t;
    if (Me && e === void 0) {
      const r = t !== void 0 && t.length === 1;
      r && (e = Le.get(t)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), r && Le.set(t, e));
    }
    return e;
  }
  toString() {
    return this.cssText;
  }
};
const Et = (i) => new dt(typeof i == "string" ? i : i + "", void 0, Pe), x = (i, ...e) => {
  const t = i.length === 1 ? i[0] : e.reduce((r, s, n) => r + ((a) => {
    if (a._$cssResult$ === !0) return a.cssText;
    if (typeof a == "number") return a;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + a + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(s) + i[n + 1], i[0]);
  return new dt(t, i, Pe);
}, At = (i, e) => {
  if (Me) i.adoptedStyleSheets = e.map((t) => t instanceof CSSStyleSheet ? t : t.styleSheet);
  else for (const t of e) {
    const r = document.createElement("style"), s = ae.litNonce;
    s !== void 0 && r.setAttribute("nonce", s), r.textContent = t.cssText, i.appendChild(r);
  }
}, We = Me ? (i) => i : (i) => i instanceof CSSStyleSheet ? ((e) => {
  let t = "";
  for (const r of e.cssRules) t += r.cssText;
  return Et(t);
})(i) : i;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: Tt, defineProperty: Mt, getOwnPropertyDescriptor: Pt, getOwnPropertyNames: Ot, getOwnPropertySymbols: Ut, getPrototypeOf: Dt } = Object, ue = globalThis, je = ue.trustedTypes, It = je ? je.emptyScript : "", Nt = ue.reactiveElementPolyfillSupport, Z = (i, e) => i, oe = { toAttribute(i, e) {
  switch (e) {
    case Boolean:
      i = i ? It : null;
      break;
    case Object:
    case Array:
      i = i == null ? i : JSON.stringify(i);
  }
  return i;
}, fromAttribute(i, e) {
  let t = i;
  switch (e) {
    case Boolean:
      t = i !== null;
      break;
    case Number:
      t = i === null ? null : Number(i);
      break;
    case Object:
    case Array:
      try {
        t = JSON.parse(i);
      } catch {
        t = null;
      }
  }
  return t;
} }, Oe = (i, e) => !Tt(i, e), Be = { attribute: !0, type: String, converter: oe, reflect: !1, useDefault: !1, hasChanged: Oe };
Symbol.metadata ??= Symbol("metadata"), ue.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
let H = class extends HTMLElement {
  static addInitializer(e) {
    this._$Ei(), (this.l ??= []).push(e);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(e, t = Be) {
    if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
      const r = Symbol(), s = this.getPropertyDescriptor(e, r, t);
      s !== void 0 && Mt(this.prototype, e, s);
    }
  }
  static getPropertyDescriptor(e, t, r) {
    const { get: s, set: n } = Pt(this.prototype, e) ?? { get() {
      return this[t];
    }, set(a) {
      this[t] = a;
    } };
    return { get: s, set(a) {
      const c = s?.call(this);
      n?.call(this, a), this.requestUpdate(e, c, r);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(e) {
    return this.elementProperties.get(e) ?? Be;
  }
  static _$Ei() {
    if (this.hasOwnProperty(Z("elementProperties"))) return;
    const e = Dt(this);
    e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(Z("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(Z("properties"))) {
      const t = this.properties, r = [...Ot(t), ...Ut(t)];
      for (const s of r) this.createProperty(s, t[s]);
    }
    const e = this[Symbol.metadata];
    if (e !== null) {
      const t = litPropertyMetadata.get(e);
      if (t !== void 0) for (const [r, s] of t) this.elementProperties.set(r, s);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [t, r] of this.elementProperties) {
      const s = this._$Eu(t, r);
      s !== void 0 && this._$Eh.set(s, t);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(e) {
    const t = [];
    if (Array.isArray(e)) {
      const r = new Set(e.flat(1 / 0).reverse());
      for (const s of r) t.unshift(We(s));
    } else e !== void 0 && t.push(We(e));
    return t;
  }
  static _$Eu(e, t) {
    const r = t.attribute;
    return r === !1 ? void 0 : typeof r == "string" ? r : typeof e == "string" ? e.toLowerCase() : void 0;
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
    for (const r of t.keys()) this.hasOwnProperty(r) && (e.set(r, this[r]), delete this[r]);
    e.size > 0 && (this._$Ep = e);
  }
  createRenderRoot() {
    const e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return At(e, this.constructor.elementStyles), e;
  }
  connectedCallback() {
    this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
  }
  enableUpdating(e) {
  }
  disconnectedCallback() {
    this._$EO?.forEach((e) => e.hostDisconnected?.());
  }
  attributeChangedCallback(e, t, r) {
    this._$AK(e, r);
  }
  _$ET(e, t) {
    const r = this.constructor.elementProperties.get(e), s = this.constructor._$Eu(e, r);
    if (s !== void 0 && r.reflect === !0) {
      const n = (r.converter?.toAttribute !== void 0 ? r.converter : oe).toAttribute(t, r.type);
      this._$Em = e, n == null ? this.removeAttribute(s) : this.setAttribute(s, n), this._$Em = null;
    }
  }
  _$AK(e, t) {
    const r = this.constructor, s = r._$Eh.get(e);
    if (s !== void 0 && this._$Em !== s) {
      const n = r.getPropertyOptions(s), a = typeof n.converter == "function" ? { fromAttribute: n.converter } : n.converter?.fromAttribute !== void 0 ? n.converter : oe;
      this._$Em = s;
      const c = a.fromAttribute(t, n.type);
      this[s] = c ?? this._$Ej?.get(s) ?? c, this._$Em = null;
    }
  }
  requestUpdate(e, t, r, s = !1, n) {
    if (e !== void 0) {
      const a = this.constructor;
      if (s === !1 && (n = this[e]), r ??= a.getPropertyOptions(e), !((r.hasChanged ?? Oe)(n, t) || r.useDefault && r.reflect && n === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, r)))) return;
      this.C(e, t, r);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(e, t, { useDefault: r, reflect: s, wrapped: n }, a) {
    r && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), n !== !0 || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || r || (t = void 0), this._$AL.set(e, t)), s === !0 && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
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
      const r = this.constructor.elementProperties;
      if (r.size > 0) for (const [s, n] of r) {
        const { wrapped: a } = n, c = this[s];
        a !== !0 || this._$AL.has(s) || c === void 0 || this.C(s, void 0, n, c);
      }
    }
    let e = !1;
    const t = this._$AL;
    try {
      e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((r) => r.hostUpdate?.()), this.update(t)) : this._$EM();
    } catch (r) {
      throw e = !1, this._$EM(), r;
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
H.elementStyles = [], H.shadowRootOptions = { mode: "open" }, H[Z("elementProperties")] = /* @__PURE__ */ new Map(), H[Z("finalized")] = /* @__PURE__ */ new Map(), Nt?.({ ReactiveElement: H }), (ue.reactiveElementVersions ??= []).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Ue = globalThis, qe = (i) => i, le = Ue.trustedTypes, Ye = le ? le.createPolicy("lit-html", { createHTML: (i) => i }) : void 0, ht = "$lit$", A = `lit$${Math.random().toFixed(9).slice(2)}$`, ut = "?" + A, Rt = `<${ut}>`, R = document, X = () => R.createComment(""), J = (i) => i === null || typeof i != "object" && typeof i != "function", De = Array.isArray, zt = (i) => De(i) || typeof i?.[Symbol.iterator] == "function", ve = `[ 	
\f\r]`, q = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Ke = /-->/g, Ze = />/g, D = RegExp(`>|${ve}(?:([^\\s"'>=/]+)(${ve}*=${ve}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Ge = /'/g, Xe = /"/g, _t = /^(?:script|style|textarea|title)$/i, Ft = (i) => (e, ...t) => ({ _$litType$: i, strings: e, values: t }), o = Ft(1), z = Symbol.for("lit-noChange"), d = Symbol.for("lit-nothing"), Je = /* @__PURE__ */ new WeakMap(), I = R.createTreeWalker(R, 129);
function pt(i, e) {
  if (!De(i) || !i.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Ye !== void 0 ? Ye.createHTML(e) : e;
}
const Ht = (i, e) => {
  const t = i.length - 1, r = [];
  let s, n = e === 2 ? "<svg>" : e === 3 ? "<math>" : "", a = q;
  for (let c = 0; c < t; c++) {
    const l = i[c];
    let h, p, u = -1, $ = 0;
    for (; $ < l.length && (a.lastIndex = $, p = a.exec(l), p !== null); ) $ = a.lastIndex, a === q ? p[1] === "!--" ? a = Ke : p[1] !== void 0 ? a = Ze : p[2] !== void 0 ? (_t.test(p[2]) && (s = RegExp("</" + p[2], "g")), a = D) : p[3] !== void 0 && (a = D) : a === D ? p[0] === ">" ? (a = s ?? q, u = -1) : p[1] === void 0 ? u = -2 : (u = a.lastIndex - p[2].length, h = p[1], a = p[3] === void 0 ? D : p[3] === '"' ? Xe : Ge) : a === Xe || a === Ge ? a = D : a === Ke || a === Ze ? a = q : (a = D, s = void 0);
    const S = a === D && i[c + 1].startsWith("/>") ? " " : "";
    n += a === q ? l + Rt : u >= 0 ? (r.push(h), l.slice(0, u) + ht + l.slice(u) + A + S) : l + A + (u === -2 ? c : S);
  }
  return [pt(i, n + (i[t] || "<?>") + (e === 2 ? "</svg>" : e === 3 ? "</math>" : "")), r];
};
class Q {
  constructor({ strings: e, _$litType$: t }, r) {
    let s;
    this.parts = [];
    let n = 0, a = 0;
    const c = e.length - 1, l = this.parts, [h, p] = Ht(e, t);
    if (this.el = Q.createElement(h, r), I.currentNode = this.el.content, t === 2 || t === 3) {
      const u = this.el.content.firstChild;
      u.replaceWith(...u.childNodes);
    }
    for (; (s = I.nextNode()) !== null && l.length < c; ) {
      if (s.nodeType === 1) {
        if (s.hasAttributes()) for (const u of s.getAttributeNames()) if (u.endsWith(ht)) {
          const $ = p[a++], S = s.getAttribute(u).split(A), ne = /([.?@])?(.*)/.exec($);
          l.push({ type: 1, index: n, name: ne[2], strings: S, ctor: ne[1] === "." ? Lt : ne[1] === "?" ? Wt : ne[1] === "@" ? jt : _e }), s.removeAttribute(u);
        } else u.startsWith(A) && (l.push({ type: 6, index: n }), s.removeAttribute(u));
        if (_t.test(s.tagName)) {
          const u = s.textContent.split(A), $ = u.length - 1;
          if ($ > 0) {
            s.textContent = le ? le.emptyScript : "";
            for (let S = 0; S < $; S++) s.append(u[S], X()), I.nextNode(), l.push({ type: 2, index: ++n });
            s.append(u[$], X());
          }
        }
      } else if (s.nodeType === 8) if (s.data === ut) l.push({ type: 2, index: n });
      else {
        let u = -1;
        for (; (u = s.data.indexOf(A, u + 1)) !== -1; ) l.push({ type: 7, index: n }), u += A.length - 1;
      }
      n++;
    }
  }
  static createElement(e, t) {
    const r = R.createElement("template");
    return r.innerHTML = e, r;
  }
}
function L(i, e, t = i, r) {
  if (e === z) return e;
  let s = r !== void 0 ? t._$Co?.[r] : t._$Cl;
  const n = J(e) ? void 0 : e._$litDirective$;
  return s?.constructor !== n && (s?._$AO?.(!1), n === void 0 ? s = void 0 : (s = new n(i), s._$AT(i, t, r)), r !== void 0 ? (t._$Co ??= [])[r] = s : t._$Cl = s), s !== void 0 && (e = L(i, s._$AS(i, e.values), s, r)), e;
}
class Vt {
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
    const { el: { content: t }, parts: r } = this._$AD, s = (e?.creationScope ?? R).importNode(t, !0);
    I.currentNode = s;
    let n = I.nextNode(), a = 0, c = 0, l = r[0];
    for (; l !== void 0; ) {
      if (a === l.index) {
        let h;
        l.type === 2 ? h = new te(n, n.nextSibling, this, e) : l.type === 1 ? h = new l.ctor(n, l.name, l.strings, this, e) : l.type === 6 && (h = new Bt(n, this, e)), this._$AV.push(h), l = r[++c];
      }
      a !== l?.index && (n = I.nextNode(), a++);
    }
    return I.currentNode = R, s;
  }
  p(e) {
    let t = 0;
    for (const r of this._$AV) r !== void 0 && (r.strings !== void 0 ? (r._$AI(e, r, t), t += r.strings.length - 2) : r._$AI(e[t])), t++;
  }
}
class te {
  get _$AU() {
    return this._$AM?._$AU ?? this._$Cv;
  }
  constructor(e, t, r, s) {
    this.type = 2, this._$AH = d, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = r, this.options = s, this._$Cv = s?.isConnected ?? !0;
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
    e = L(this, e, t), J(e) ? e === d || e == null || e === "" ? (this._$AH !== d && this._$AR(), this._$AH = d) : e !== this._$AH && e !== z && this._(e) : e._$litType$ !== void 0 ? this.$(e) : e.nodeType !== void 0 ? this.T(e) : zt(e) ? this.k(e) : this._(e);
  }
  O(e) {
    return this._$AA.parentNode.insertBefore(e, this._$AB);
  }
  T(e) {
    this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
  }
  _(e) {
    this._$AH !== d && J(this._$AH) ? this._$AA.nextSibling.data = e : this.T(R.createTextNode(e)), this._$AH = e;
  }
  $(e) {
    const { values: t, _$litType$: r } = e, s = typeof r == "number" ? this._$AC(e) : (r.el === void 0 && (r.el = Q.createElement(pt(r.h, r.h[0]), this.options)), r);
    if (this._$AH?._$AD === s) this._$AH.p(t);
    else {
      const n = new Vt(s, this), a = n.u(this.options);
      n.p(t), this.T(a), this._$AH = n;
    }
  }
  _$AC(e) {
    let t = Je.get(e.strings);
    return t === void 0 && Je.set(e.strings, t = new Q(e)), t;
  }
  k(e) {
    De(this._$AH) || (this._$AH = [], this._$AR());
    const t = this._$AH;
    let r, s = 0;
    for (const n of e) s === t.length ? t.push(r = new te(this.O(X()), this.O(X()), this, this.options)) : r = t[s], r._$AI(n), s++;
    s < t.length && (this._$AR(r && r._$AB.nextSibling, s), t.length = s);
  }
  _$AR(e = this._$AA.nextSibling, t) {
    for (this._$AP?.(!1, !0, t); e !== this._$AB; ) {
      const r = qe(e).nextSibling;
      qe(e).remove(), e = r;
    }
  }
  setConnected(e) {
    this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
  }
}
class _e {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(e, t, r, s, n) {
    this.type = 1, this._$AH = d, this._$AN = void 0, this.element = e, this.name = t, this._$AM = s, this.options = n, r.length > 2 || r[0] !== "" || r[1] !== "" ? (this._$AH = Array(r.length - 1).fill(new String()), this.strings = r) : this._$AH = d;
  }
  _$AI(e, t = this, r, s) {
    const n = this.strings;
    let a = !1;
    if (n === void 0) e = L(this, e, t, 0), a = !J(e) || e !== this._$AH && e !== z, a && (this._$AH = e);
    else {
      const c = e;
      let l, h;
      for (e = n[0], l = 0; l < n.length - 1; l++) h = L(this, c[r + l], t, l), h === z && (h = this._$AH[l]), a ||= !J(h) || h !== this._$AH[l], h === d ? e = d : e !== d && (e += (h ?? "") + n[l + 1]), this._$AH[l] = h;
    }
    a && !s && this.j(e);
  }
  j(e) {
    e === d ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
  }
}
class Lt extends _e {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(e) {
    this.element[this.name] = e === d ? void 0 : e;
  }
}
class Wt extends _e {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(e) {
    this.element.toggleAttribute(this.name, !!e && e !== d);
  }
}
class jt extends _e {
  constructor(e, t, r, s, n) {
    super(e, t, r, s, n), this.type = 5;
  }
  _$AI(e, t = this) {
    if ((e = L(this, e, t, 0) ?? d) === z) return;
    const r = this._$AH, s = e === d && r !== d || e.capture !== r.capture || e.once !== r.once || e.passive !== r.passive, n = e !== d && (r === d || s);
    s && this.element.removeEventListener(this.name, this, r), n && this.element.addEventListener(this.name, this, e), this._$AH = e;
  }
  handleEvent(e) {
    typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
  }
}
class Bt {
  constructor(e, t, r) {
    this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = r;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(e) {
    L(this, e);
  }
}
const qt = Ue.litHtmlPolyfillSupport;
qt?.(Q, te), (Ue.litHtmlVersions ??= []).push("3.3.3");
const Yt = (i, e, t) => {
  const r = t?.renderBefore ?? e;
  let s = r._$litPart$;
  if (s === void 0) {
    const n = t?.renderBefore ?? null;
    r._$litPart$ = s = new te(e.insertBefore(X(), n), n, void 0, t ?? {});
  }
  return s._$AI(i), s;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Ie = globalThis;
let b = class extends H {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    const e = super.createRenderRoot();
    return this.renderOptions.renderBefore ??= e.firstChild, e;
  }
  update(e) {
    const t = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = Yt(t, this.renderRoot, this.renderOptions);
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
b._$litElement$ = !0, b.finalized = !0, Ie.litElementHydrateSupport?.({ LitElement: b });
const Kt = Ie.litElementPolyfillSupport;
Kt?.({ LitElement: b });
(Ie.litElementVersions ??= []).push("4.2.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Zt = { attribute: !0, type: String, converter: oe, reflect: !1, hasChanged: Oe }, Gt = (i = Zt, e, t) => {
  const { kind: r, metadata: s } = t;
  let n = globalThis.litPropertyMetadata.get(s);
  if (n === void 0 && globalThis.litPropertyMetadata.set(s, n = /* @__PURE__ */ new Map()), r === "setter" && ((i = Object.create(i)).wrapped = !0), n.set(t.name, i), r === "accessor") {
    const { name: a } = t;
    return { set(c) {
      const l = e.get.call(this);
      e.set.call(this, c), this.requestUpdate(a, l, i, !0, c);
    }, init(c) {
      return c !== void 0 && this.C(a, void 0, i, c), c;
    } };
  }
  if (r === "setter") {
    const { name: a } = t;
    return function(c) {
      const l = this[a];
      e.call(this, c), this.requestUpdate(a, l, i, !0, c);
    };
  }
  throw Error("Unsupported decorator location: " + r);
};
function v(i) {
  return (e, t) => typeof t == "object" ? Gt(i, e, t) : ((r, s, n) => {
    const a = s.hasOwnProperty(n);
    return s.constructor.createProperty(n, r), a ? Object.getOwnPropertyDescriptor(s, n) : void 0;
  })(i, e, t);
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function _(i) {
  return v({ ...i, state: !0, attribute: !1 });
}
const y = "–";
function M(i, e, t) {
  return new Intl.NumberFormat(e, {
    minimumFractionDigits: t,
    maximumFractionDigits: t
  }).format(i);
}
function w(i, e, t = !1) {
  return i === null ? y : `${t ? "~" : ""}${M(i, e, 3)} kWh`;
}
function Qe(i, e, t = !1) {
  return i === null ? y : `${t ? "~" : ""}${M(i, e, 0)} kWh`;
}
function et(i, e, t) {
  if (i === null)
    return y;
  try {
    return new Intl.NumberFormat(e, {
      style: "currency",
      currency: t,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(i);
  } catch {
    return `${M(i, e, 0)} ${t}`;
  }
}
function tt(i) {
  if (i === null)
    return y;
  const e = Math.round(i);
  return e < 60 ? `${e} min` : `${Math.round(e / 60)} h`;
}
function W(i, e, t) {
  if (i === null)
    return y;
  try {
    return new Intl.NumberFormat(e, { style: "currency", currency: t }).format(i);
  } catch {
    return `${M(i, e, 2)} ${t}`;
  }
}
function Xt(i, e, t) {
  if (i === null)
    return y;
  try {
    return `${new Intl.NumberFormat(e, {
      style: "currency",
      currency: t,
      minimumFractionDigits: 3,
      maximumFractionDigits: 4
    }).format(i)} / kWh`;
  } catch {
    return `${M(i, e, 4)} ${t} / kWh`;
  }
}
function C(i) {
  if (i === null)
    return y;
  const e = Math.round(i);
  if (e < 60)
    return `${e} min`;
  const t = Math.floor(e / 60), r = String(e % 60).padStart(2, "0");
  return `${t}:${r} h`;
}
function T(i, e) {
  return i === null ? y : `${M(i, e, 0)} %`;
}
function Ne(i, e) {
  return i === null ? y : `${M(i, e, 0)} km`;
}
function gt(i, e) {
  return i === null ? y : `${M(i, e, 1)} kW`;
}
function N(i, e, t) {
  return i === null ? y : new Intl.DateTimeFormat(e, {
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: t
  }).format(new Date(i));
}
function ce(i, e, t) {
  return i === null ? y : new Intl.DateTimeFormat(e, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: t
  }).format(new Date(i));
}
function $e(i, e, t) {
  return new Intl.DateTimeFormat(e, { month: t, timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, i - 1, 1))
  );
}
function pe(i, e) {
  const t = () => e();
  return i.connection.addEventListener("ready", t), () => i.connection.removeEventListener("ready", t);
}
function Jt(i) {
  return i.failed ? { kind: "retry" } : i.started ? { kind: "reload", year: i.year, open: i.open } : { kind: "none" };
}
const Qt = "component.ev_charging.selector.panel.options.";
function F(i) {
  return (e, t) => {
    const r = i[Qt + e];
    return r === void 0 ? e : t ? r.replace(
      /\{(\w+)\}/g,
      (s, n) => n in t ? String(t[n]) : s
    ) : r;
  };
}
const ye = /* @__PURE__ */ new Map();
function ie(i) {
  const e = i.language;
  let t = ye.get(e);
  return t === void 0 && (t = i.callWS({
    type: "frontend/get_translations",
    language: e,
    category: "selector",
    integration: ["ev_charging"]
  }).then((r) => F(r.resources)), t.catch(() => ye.delete(e)), ye.set(e, t)), t;
}
const Re = 6e4;
function ei(i, e, t) {
  if (i.net_duration_min === null)
    return null;
  const r = i.state === "charging";
  return i.net_duration_min + (r ? (t - e) / Re : 0);
}
function ti(i, e) {
  return i.session_start === null ? null : Math.max((e - new Date(i.session_start).getTime()) / Re, 0);
}
function ii(i, e) {
  if (i.charge_end === null)
    return null;
  const t = (new Date(i.charge_end).getTime() - e) / Re;
  return t > 0 ? t : null;
}
function ri(i) {
  const e = i.energy_grid_kwh, t = i.energy_solar_kwh;
  return e === null || t === null || e + t <= 0 ? null : t / (e + t) * 100;
}
function si(i) {
  let e = 0, t = 0;
  for (const r of i)
    r.energy_grid_kwh !== null && r.energy_solar_kwh !== null && (e += r.energy_grid_kwh, t += r.energy_solar_kwh);
  return e + t > 0 ? t / (e + t) * 100 : null;
}
function Ce(i, e) {
  const t = (r) => new Intl.DateTimeFormat("en-CA", {
    timeZone: e.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(r);
  return t(new Date(i).getTime()) === t(e.now) ? ce(i, e.locale, e.timeZone) : N(i, e.locale, e.timeZone);
}
function ni(i) {
  return i("live_title");
}
function ai(i, e) {
  if (i.kind === "external")
    return e("live_block_external");
  const t = i.wallbox?.name.trim();
  return t || e("live_title");
}
function oi(i, e, t) {
  if (i.soc_start === null && i.soc === null)
    return null;
  const r = i.soc_start !== null && i.soc !== null ? `${T(i.soc_start, t)} → ${T(i.soc, t)}` : T(i.soc ?? i.soc_start, t);
  return i.soc_target === null ? r : `${r} (${e("live_soc_target", { target: i.soc_target })})`;
}
function li(i, e, t) {
  const r = [
    i.odometer_km === null ? null : Ne(i.odometer_km, t),
    oi(i, e, t)
  ].filter((s) => s !== null);
  return r.length === 0 ? null : r.join(" · ");
}
function ci(i, e, t) {
  return i.charge_end !== null ? ce(i.charge_end, t.locale, t.timeZone) : i.charge_end_missing === "no_power" ? e("live_charge_end_no_power") : null;
}
const di = {
  ac: "charge_type_ac",
  dc: "charge_type_dc"
};
function hi(i, e) {
  return i.charge_type === null ? null : e(di[i.charge_type]);
}
function ui(i, e) {
  switch (i.plug?.state) {
    case "not_connected":
      return e("live_idle_not_connected");
    case "unavailable":
      return e("live_idle_plug_unavailable");
    default:
      return e("live_idle");
  }
}
function _i(i, e, t) {
  const r = i.state_since === null ? null : Ce(i.state_since, t);
  switch (i.state) {
    case "candidate":
      return e("live_status_candidate");
    case "charging":
      return r === null ? e("live_state_charging") : e("live_status_charging", { time: r });
    case "paused":
      return i.waiting_for_power ? e("live_status_waiting_for_power") : r === null ? e("live_status_paused") : e("live_status_paused_since", { time: r });
    case "error":
      return r === null ? e("live_state_error") : e("live_status_error", { time: r });
    case "awaiting_final":
      return e("live_status_awaiting_final");
    default:
      return e("live_idle");
  }
}
function pi(i, e) {
  return i.phase_count === 0 ? null : i.phase_count === 1 ? e("live_phase_one") : e("live_phase_other", { count: i.phase_count });
}
function gi(i, e, t) {
  const r = i.plug;
  if (r === null)
    return "";
  switch (r.state) {
    case "connected":
      return e("live_plug_connected");
    case "not_connected":
      return e("live_plug_not_connected");
    default:
      return r.unavailable_since !== null && r.timeout_at !== null ? e("live_plug_unavailable_timeout", {
        since: Ce(r.unavailable_since, t),
        timeout: Ce(r.timeout_at, t)
      }) : e("live_plug_unavailable");
  }
}
function fi(i, e) {
  return i.vehicle_guest ? e("live_vehicle_guest") : i.vehicle !== null ? i.vehicle.name : i.identification_decided ? e("unassigned") : e("live_assign_detecting");
}
const mi = {
  rfid: "identification_rfid",
  emaid: "identification_emaid",
  vehicle_api: "identification_vehicle_api",
  manual: "identification_manual"
};
function ft(i, e) {
  const t = i.identification_source;
  if (!i.identification_decided || i.vehicle === null || t === null)
    return null;
  const r = mi[t];
  return r === void 0 ? null : e("live_assign_via", { source: e(r) });
}
function vi(i, e) {
  const t = i.identification_read;
  if (t === null || t.state === "read" && ft(i, e) !== null)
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
function $i(i, e) {
  if (i.counter === null || i.counter.authoritative === null)
    return null;
  const { authoritative: t, switched: r } = i.counter, s = e(t === "total" ? "live_counter_total" : "live_counter_session");
  return r ? e("live_counter_switched", { counter: s }) : e("live_counter", { counter: s });
}
function yi(i, e, t) {
  const r = i.energy_unallocated_kwh;
  return r === null || r <= 0 ? null : e("live_unallocated", { energy: w(r, t) });
}
function bi(i, e) {
  return i.sources === null ? { split: null, cost: null } : {
    split: i.energy_grid_kwh === null && !i.sources.grid_balance ? e("live_missing_split") : null,
    cost: i.cost === null && !i.sources.grid_price ? e("live_missing_cost") : null
  };
}
function wi(i, e) {
  return i.charge_error_source === "wallbox" ? e("flag_charge_error_wallbox") : i.charge_error_source === "vehicle" ? e("flag_charge_error_vehicle") : null;
}
const P = x`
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
var xi = Object.defineProperty, O = (i, e, t, r) => {
  for (var s = void 0, n = i.length - 1, a; n >= 0; n--)
    (a = i[n]) && (s = a(e, t, s) || s);
  return s && xi(e, t, s), s;
};
const Si = "ev_charging/live/subscribe", ki = 1e3;
class E extends b {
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
    }, ki), this.hass && this._started && this._subscribe(this.hass), this.hass && this._watchConnection(this.hass);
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
    this._connectionUnsub || (this._connectionUnsub = pe(e, () => {
      (this._failed || this._noWallbox) && this.hass && this._subscribe(this.hass);
    }));
  }
  async _start(e) {
    try {
      this._t = await ie(e);
    } catch (t) {
      console.error("ev_charging: loading translations failed", t), this._t = F({});
    }
    await this._subscribe(e);
  }
  async _subscribe(e) {
    this._release(), this._failed = !1, this._noWallbox = !1;
    const t = e.connection.subscribeMessage(
      (r) => {
        this._live = r, this._received = Date.now(), this._now = this._received;
      },
      { type: Si }
    );
    this._unsubscribe = t;
    try {
      await t;
    } catch (r) {
      this._unsubscribe = void 0, r.code === "not_found" ? this._noWallbox = !0 : (console.error("ev_charging: subscribing to the live values failed", r), this._failed = !0);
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
  _vehicle(e, t, r) {
    const s = !e.vehicle_guest && e.vehicle === null, n = li(e, t, r);
    return o`<div class="vehicle ${s ? "unassigned" : ""}">${fi(e, t)}</div>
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
  _status(e, t, r) {
    const s = pi(e, t), n = [
      ft(e, t),
      e.kind === "wallbox" ? gi(e, t, r) : null,
      vi(e, t)
    ].filter((a) => a !== null && a !== "");
    return o`<div class="status">
      <div class="state">
        ${_i(e, t, r)}${s === null ? d : o` · ${s}`}
      </div>
      ${n.map((a) => o`<div class="line">${a}</div>`)}
    </div>`;
  }
  // The data situation: which counter carries the energy, and energy that could
  // not be assigned. Wallbox blocks only; an external block has neither.
  _situation(e, t, r) {
    const s = [$i(e, t), yi(e, t, r)].filter(
      (n) => n !== null
    );
    return s.length === 0 ? d : o`<div class="situation">${s.map((n) => o`<div>${n}</div>`)}</div>`;
  }
  _flags(e, t) {
    const r = [], s = wi(e, t);
    return s !== null && r.push(o`<span class="chip alert">${s}</span>`), e.location_conflict && r.push(o`<span class="chip warn">${t("flag_location_conflict")}</span>`), e.identification_conflict && r.push(o`<span class="chip warn">${t("flag_identification_conflict")}</span>`), e.flagged && r.push(o`<span class="chip warn">${t("status_flagged")}</span>`), r.length === 0 ? d : o`<div class="flags">${r}</div>`;
  }
  // Wallbox blocks show the grid/solar split, the cost and the price; external
  // blocks never have those and show the address, charge type and range instead.
  _details(e, t, r) {
    const s = r.locale?.language ?? r.language, n = e.currency || r.config.currency, a = ci(e, t, {
      locale: s,
      timeZone: r.config.time_zone,
      now: this._now
    }), c = a === null ? d : this._row(t("live_charge_end"), a);
    let l = d, h = d;
    if (e.kind === "wallbox") {
      const p = ri(e), u = bi(e, t), $ = e.energy_grid_kwh === null || e.energy_solar_kwh === null ? u.split === null ? d : this._row(`${t("detail_energy_grid")} / ${t("detail_energy_solar")}`, u.split) : this._row(
        `${t("detail_energy_grid")} / ${t("detail_energy_solar")}`,
        `${w(e.energy_grid_kwh, s)} / ${w(
          e.energy_solar_kwh,
          s
        )}${p === null ? "" : ` (${t("live_solar_share", { percent: Math.round(p) })})`}`
      ), S = e.effective_price === null ? d : this._row(t("live_price"), Xt(e.effective_price, s, n));
      l = o`${$}
        ${this._row(t("live_cost"), u.cost ?? W(e.cost, s, n))}
        ${S}`;
    } else {
      const p = hi(e, t), u = ii(e, this._now);
      l = o`
        ${e.address === null ? d : this._row(t("live_address"), e.address)}
        ${p === null ? d : this._row(t("live_charge_type"), p)}
        ${e.range_km === null ? d : this._row(t("live_range"), Ne(e.range_km, s))}
      `, h = u === null ? d : this._row(t("live_remaining_time"), C(u));
    }
    return o`<dl>
      ${this._row(t("live_power"), gt(e.charge_power_kw, s))}
      ${this._row(t("live_energy"), w(e.energy_kwh, s, e.energy_is_estimate))}
      ${l}
      ${this._row(
      t("live_charge_time"),
      C(ei(e, this._received, this._now))
    )}
      ${this._row(t("live_plug_time"), C(ti(e, this._now)))}
      ${c} ${h}
    </dl>`;
  }
  // One block: the wallbox's own session, or one vehicle's own external session.
  _block(e, t, r) {
    const s = ai(e, t);
    if (!e.active)
      return o`<div class="block">
        <h3><span>${s}</span></h3>
        <div class="message">${ui(e, t)}</div>
      </div>`;
    const n = `live_state_${e.state}`;
    return o`<div class="block">
      <h3>
        <span>${s}</span>
        <span class="chip ${e.state === "error" ? "alert" : ""}">${t(n)}</span>
      </h3>
      ${this._vehicle(e, t, r.locale?.language ?? r.language)}
      ${this._status(e, t, this._format(r))}
      ${this._details(e, t, r)}
      ${this._situation(e, t, r.locale?.language ?? r.language)}
      ${this._flags(e, t)}
    </div>`;
  }
  render() {
    const e = this._t, t = this.hass;
    if (!e || !t)
      return o`<div class="spinner" role="progressbar"></div>`;
    const r = this._config.title ?? ni(e);
    if (this._noWallbox)
      return o`<h2>${r}</h2>
        <div class="message">${e("live_no_wallbox")}</div>`;
    if (this._failed)
      return o`<h2>${r}</h2>
        <div class="message">
          <span>${e("load_error")}</span>
          <button class="text" @click=${() => this._retry()}>${e("retry")}</button>
        </div>`;
    const s = this._live;
    return s === void 0 ? o`<h2>${r}</h2>
        <div class="spinner" role="progressbar"></div>` : o`<h2>${r}</h2>
      ${s.map((n) => this._block(n, e, t))}`;
  }
  static {
    this.styles = [
      P,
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
O([
  v({ attribute: !1 })
], E.prototype, "hass");
O([
  _()
], E.prototype, "_config");
O([
  _()
], E.prototype, "_t");
O([
  _()
], E.prototype, "_live");
O([
  _()
], E.prototype, "_received");
O([
  _()
], E.prototype, "_now");
O([
  _()
], E.prototype, "_failed");
O([
  _()
], E.prototype, "_noWallbox");
async function mt(i, e) {
  return (await i.callWS({
    type: "ev_charging/sessions/list",
    ...e
  })).sessions;
}
function Ci(i, e) {
  return i.callWS({ type: "ev_charging/sessions/list", year: e });
}
async function Ei(i) {
  return (await i.callWS({
    type: "ev_charging/vehicles/list"
  })).vehicles;
}
async function Ai(i) {
  return (await i.callWS({ type: "ev_charging/sessions/open" })).sessions;
}
async function Ti(i, e, t) {
  return (await i.callWS({
    type: "ev_charging/sessions/update",
    session_id: e,
    ...t
  })).session;
}
async function Mi(i, e) {
  await i.callWS({ type: "ev_charging/sessions/delete", session_id: e });
}
async function Pi(i, e) {
  return (await i.callWS({
    type: "ev_charging/sessions/close_followup",
    session_id: e
  })).session;
}
async function Oi(i, e) {
  return (await i.callWS({
    type: "ev_charging/sessions/resolve_flag",
    session_id: e
  })).session;
}
async function Ui(i, e, t) {
  return (await i.callWS({
    type: "ev_charging/sessions/correct_vehicle",
    session_id: e,
    vehicle_id: t
  })).session;
}
async function Di(i, e) {
  return (await i.callWS({
    type: "ev_charging/sessions/create",
    ...e
  })).session;
}
function it(i, e, t, r) {
  return i.callWS({
    type: "ev_charging/sessions/merge",
    session_ids: e,
    odometer_km: t,
    dry_run: r
  });
}
const vt = "__unassigned__", ze = "__none__", de = {
  vehicle: "",
  location: "",
  chargeType: "",
  card: "",
  status: ""
};
function ee(i, e) {
  const t = new Intl.DateTimeFormat("en-US", {
    timeZone: e,
    year: "numeric",
    month: "numeric"
  }).formatToParts(i), r = (s) => Number(t.find((n) => n.type === s)?.value ?? 0);
  return { year: r("year"), month: r("month") };
}
function $t(i) {
  return i ? ["overview", "detail", "correction"] : ["overview", "detail"];
}
function Ii(i, e) {
  return $t(e).includes(i) ? i : "overview";
}
function Ni(i, e) {
  return { view: "overview", ...ee(i, e), filters: { ...de } };
}
function Ri(i, e, t) {
  const r = i * 12 + (e - 1) + t;
  return { year: Math.floor(r / 12), month: r % 12 + 1 };
}
const yt = [
  ["vehicle", "vehicle"],
  ["location", "location"],
  ["chargeType", "charge_type"],
  ["status", "status"]
];
function zi(i) {
  const e = new URLSearchParams({ year: String(i.year), month: String(i.month) });
  for (const [t, r] of yt)
    i.filters[t] !== "" && e.set(r, i.filters[t]);
  return `/${i.view}?${e.toString()}`;
}
function Fi(i, e) {
  const t = {}, r = i.split("/").filter((h) => h !== "")[0];
  r === "overview" || r === "detail" || r === "correction" ? t.view = r : r === "followup" && (t.view = "correction");
  const s = new URLSearchParams(e), n = Number(s.get("year")), a = Number(s.get("month"));
  Number.isInteger(n) && n >= 1e3 && n <= 9999 && Number.isInteger(a) && a >= 1 && a <= 12 && (t.year = n, t.month = a);
  const c = { ...de };
  let l = !1;
  for (const [h, p] of yt) {
    const u = s.get(p);
    u && (c[h] = u, l = !0);
  }
  return l && (t.filters = c), t;
}
function be(i) {
  const e = i.reduce((t, r) => t + (r ?? 0), 0);
  return Math.round(e * 1e4) / 1e4;
}
function G(i) {
  return {
    count: i.length,
    energy_kwh: be(i.map((e) => e.energy_kwh)),
    energy_is_estimate: i.some((e) => e.energy_is_estimate),
    cost: be(i.map((e) => e.cost)),
    charge_duration_min: be(i.map((e) => e.charge_duration_min)),
    open_followups: i.filter(
      (e) => e.status !== "complete" || e.open_fields.length > 0
    ).length
  };
}
function Hi(i, e) {
  return ee(new Date(i.plug_start), e).month;
}
function Ee(i, e, t) {
  return i.filter((r) => Hi(r, t) === e);
}
function Vi(i, e) {
  return Array.from({ length: 12 }, (t, r) => ({
    month: r + 1,
    ...G(Ee(i, r + 1, e))
  }));
}
function Li(i) {
  const e = i.filter((r) => r.location === "external"), t = i.filter((r) => r.location !== "external");
  return {
    all: G(i),
    internal: G(t),
    external: G(e)
  };
}
function Wi(i) {
  let e = null;
  return i.latitude !== null && i.longitude !== null ? e = `${i.latitude},${i.longitude}` : i.address && (e = i.address), e === null ? null : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e)}`;
}
function ji(i) {
  return Object.values(i).some((e) => e !== "");
}
function we(i, e) {
  return i.filter((t) => {
    if (e.vehicle === vt) {
      if (t.vehicle_id !== null) return !1;
    } else if (e.vehicle !== "" && t.vehicle_id !== e.vehicle)
      return !1;
    if (e.location !== "" && t.location !== e.location || e.chargeType !== "" && t.charge_type !== e.chargeType || e.status !== "" && t.status !== e.status) return !1;
    if (e.card === ze) {
      if (t.card_uid !== null) return !1;
    } else if (e.card !== "" && t.card_uid !== e.card)
      return !1;
    return !0;
  });
}
function Bi(i, e) {
  const t = /* @__PURE__ */ new Map();
  for (const r of i)
    t.set(r.id, r.name);
  for (const r of e)
    r.vehicle_id !== null && !t.has(r.vehicle_id) && t.set(r.vehicle_id, r.vehicle_name ?? r.vehicle_id);
  return [...t].map(([r, s]) => ({ value: r, label: s }));
}
function qi(i, e, t) {
  const r = new Set(
    e.map((n) => n.card_uid).filter((n) => n !== null)
  ), s = /* @__PURE__ */ new Map();
  for (const n of i) {
    const a = [...r].find(
      (c) => c !== "" && (n.uid.startsWith(c) || n.uid.endsWith(c))
    );
    s.set(a ?? n.uid, n.label || n.uid);
  }
  for (const n of e)
    n.card_uid !== null && !s.has(n.card_uid) && s.set(n.card_uid, n.card_label || n.card_uid);
  return t !== "" && t !== ze && !s.has(t) && s.set(t, t), [...s].map(([n, a]) => ({ value: n, label: a }));
}
function Yi(i, e, t) {
  return [.../* @__PURE__ */ new Set([...i, e, t])].sort((r, s) => s - r);
}
function Ki(i) {
  return i.phases_recorded ? i.phases.length === 0 ? "detail_no_phases" : null : "detail_phases_not_recorded";
}
var Zi = Object.defineProperty, re = (i, e, t, r) => {
  for (var s = void 0, n = i.length - 1, a; n >= 0; n--)
    (a = i[n]) && (s = a(e, t, s) || s);
  return s && Zi(e, t, s), s;
};
const Gi = 600 * 1e3, Xi = "ev_charging/live/subscribe";
class j extends b {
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
    }, Gi), this.hass && this._started && this._watchSessions(this.hass), this.hass && this._watchConnection(this.hass);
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
    this._connectionUnsub || (this._connectionUnsub = pe(e, () => {
      this._failed && this._retry();
    }));
  }
  async _start(e) {
    try {
      this._t = await ie(e);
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
        const r = t.filter((s) => s.active).length;
        r < this._activeCount && this.hass && this._load(this.hass, !0), this._activeCount = r;
      },
      { type: Xi }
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
    const { year: r, month: s } = ee(/* @__PURE__ */ new Date(), e.config.time_zone);
    try {
      this._sessions = await mt(e, { year: r, month: s }), this._failed = !1;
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
    const r = t.locale?.language ?? t.language, { year: s, month: n } = ee(/* @__PURE__ */ new Date(), t.config.time_zone), a = this._config.title ?? new Intl.DateTimeFormat(r, { month: "long", year: "numeric", timeZone: "UTC" }).format(
      new Date(Date.UTC(s, n - 1, 1))
    );
    if (this._sessions === void 0)
      return o`<h2>${a}</h2>
        <div class="spinner" role="progressbar"></div>`;
    const c = G(this._sessions), l = si(this._sessions);
    return o`
      <h2>${a}</h2>
      <dl>
        ${this._row(e("total_energy"), w(c.energy_kwh, r, c.energy_is_estimate))}
        ${this._row(e("total_cost"), W(c.cost, r, t.config.currency))}
        ${this._row(e("month_solar_share"), T(l, r))}
      </dl>
    `;
  }
  static {
    this.styles = [
      P,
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
re([
  v({ attribute: !1 })
], j.prototype, "hass");
re([
  _()
], j.prototype, "_config");
re([
  _()
], j.prototype, "_t");
re([
  _()
], j.prototype, "_sessions");
re([
  _()
], j.prototype, "_failed");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Ji = { ATTRIBUTE: 1 }, Qi = (i) => (...e) => ({ _$litDirective$: i, values: e });
class er {
  constructor(e) {
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AT(e, t, r) {
    this._$Ct = e, this._$AM = t, this._$Ci = r;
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
const K = Qi(class extends er {
  constructor(i) {
    if (super(i), i.type !== Ji.ATTRIBUTE || i.name !== "class" || i.strings?.length > 2) throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.");
  }
  render(i) {
    return " " + Object.keys(i).filter((e) => i[e]).join(" ") + " ";
  }
  update(i, [e]) {
    if (this.st === void 0) {
      this.st = /* @__PURE__ */ new Set(), i.strings !== void 0 && (this.nt = new Set(i.strings.join(" ").split(/\s/).filter((r) => r !== "")));
      for (const r in e) e[r] && !this.nt?.has(r) && this.st.add(r);
      return this.render(e);
    }
    const t = i.element.classList;
    for (const r of this.st) r in e || (t.remove(r), this.st.delete(r));
    for (const r in e) {
      const s = !!e[r];
      s === this.st.has(r) || this.nt?.has(r) || (s ? (t.add(r), this.st.add(r)) : (t.remove(r), this.st.delete(r)));
    }
    return z;
  }
});
function Ae(i, e) {
  return i.vehicle_id === null ? e("unassigned") : i.vehicle_name ?? i.vehicle_id;
}
const tr = [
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
function ir(i) {
  return tr.includes(i);
}
function rr(i, e) {
  return ir(i) ? e(`field_${i}`) : i;
}
function sr(i, e) {
  return i.includes(e) ? i.filter((t) => t !== e) : [...i, e];
}
function nr(i, e) {
  const t = new Set(e.map((r) => r.id));
  return i.filter((r) => t.has(r));
}
function rt(i, e) {
  const t = new Set(i);
  return e.filter((r) => t.has(r.id) && r.odometer_km === null).sort((r, s) => Date.parse(r.plug_start) - Date.parse(s.plug_start));
}
function ar(i, e) {
  const t = {};
  for (const r of i) {
    const s = e[r.id]?.trim();
    if (!s)
      continue;
    const n = Number(s);
    Number.isFinite(n) && n >= 0 && (t[r.id] = n);
  }
  return t;
}
const or = "M12,11.5A2.5,2.5 0 0,1 9.5,9A2.5,2.5 0 0,1 12,6.5A2.5,2.5 0 0,1 14.5,9A2.5,2.5 0 0,1 12,11.5M12,2A7,7 0 0,0 5,9C5,14.25 12,22 12,22C12,22 19,14.25 19,9A7,7 0 0,0 12,2Z";
function m(i, e) {
  return e === null || e === "" || e === y ? d : o`<dt class="muted">${i}</dt>
    <dd>${e}</dd>`;
}
function lr(i, e) {
  const t = Wi(i);
  return i.address === null && t === null ? null : o`${i.address ?? d}${t === null ? d : o`<a
        class="map"
        href=${t}
        target="_blank"
        rel="noopener noreferrer"
        title=${e("detail_map_link")}
        aria-label=${e("detail_map_link")}
        ><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d=${or} fill="currentColor"></path></svg
        >${i.address === null ? e("detail_map_link") : d}</a
      >`}`;
}
function cr(i, e, t) {
  const r = Ki(i);
  if (r !== null)
    return o`<p class="muted">${e(r)}</p>`;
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
      ${i.phases.map(
    (a) => o`<tr>
          <td>${ce(a.start, s, n)}</td>
          <td>${ce(a.end, s, n)}</td>
          <td class="num">${C(a.duration_min)}</td>
          <td class="num">${w(a.energy_kwh, s)}</td>
          <td class="num">${W(a.cost, s, t.config.currency)}</td>
        </tr>`
  )}
    </tbody>
  </table>`;
}
function bt(i, e, t) {
  const r = t.locale.language, s = t.config.time_zone, n = e("detail_not_recorded"), a = i.soc_start === null && i.soc_end === null ? null : `${T(i.soc_start, r)} → ${T(i.soc_end, r)}`;
  return o`<div class="body">
    <dl>
      ${m(e("detail_plug_start"), N(i.plug_start, r, s))}
      ${m(e("detail_plug_end"), N(i.plug_end, r, s))}
      ${m(e("detail_plug_duration"), C(i.plug_duration_min))}
      ${m(e("detail_charge_duration"), C(i.charge_duration_min))}
      ${i.pause_duration_min ? m(e("detail_pause_duration"), C(i.pause_duration_min)) : d}
      ${m(e("detail_soc"), a)}
      ${m(e("detail_odometer"), Ne(i.odometer_km, r))}
      ${m(e("detail_power_avg"), gt(i.power_avg_kw, r))}
      ${i.location === "home" ? o`${m(
    e("detail_energy_grid"),
    i.energy_grid_kwh === null ? n : w(i.energy_grid_kwh, r)
  )}
          ${m(
    e("detail_energy_solar"),
    i.energy_solar_kwh === null ? n : w(i.energy_solar_kwh, r)
  )}` : d}
      ${i.energy_unallocated_kwh > 0 ? m(e("detail_energy_unallocated"), w(i.energy_unallocated_kwh, r)) : d}
      ${m(e("detail_card"), i.card_label ?? i.card_uid)}
      ${m(e("detail_identification"), e(`identification_${i.identification_source}`))}
      ${m(e("detail_address"), lr(i, e))}
      ${m(e("detail_provider"), i.provider)}
      ${m(e("detail_note"), i.note)}
      ${i.open_fields.length > 0 ? m(
    e("detail_open_fields"),
    i.open_fields.map((c) => rr(c, e)).join(", ")
  ) : d}
    </dl>
    ${cr(i, e, t)}
  </div>`;
}
const wt = x`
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
`, xt = [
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
], dr = {
  soc_start: ["soc_start"],
  soc_end: ["soc_end"],
  odometer_km: ["odometer_km"],
  cost: ["cost"],
  energy_kwh: ["soc_start", "soc_end", "energy_billed_kwh"]
};
function hr(i) {
  const e = /* @__PURE__ */ new Set();
  for (const t of i.open_fields)
    for (const r of dr[t] ?? [])
      e.add(r);
  return xt.filter((t) => e.has(t));
}
function st(i) {
  return i.status === "flagged" || i.identification_conflict;
}
function nt(i) {
  return i.status === "followup_open" || i.open_fields.length > 0;
}
function ur(i) {
  return xt.filter((e) => e === "charge_type" ? i.charge_type_source === "heuristic" : e === "plug_end" ? i.plug_end === null : e === "location_conflict" ? i.location_conflict : !0);
}
function k(i, e) {
  return o`<label class="edit-row"><span class="muted">${i}</span>${e}</label>`;
}
function Y(i, e, t, r, s, n) {
  return o`<input
    type="number"
    min=${r}
    max=${s ?? d}
    step=${n}
    .value=${e}
    @input=${(a) => t(i, a.target.value)}
  />`;
}
function xe(i, e, t) {
  return o`<input
    type="text"
    .value=${e}
    @input=${(r) => t(i, r.target.value)}
  />`;
}
function _r(i, e, t, r, s) {
  const n = t[e] ?? "";
  switch (e) {
    case "soc_start":
      return k(s("field_soc_start"), Y(e, n, r, 0, 100, "0.1"));
    case "soc_end":
      return k(s("field_soc_end"), Y(e, n, r, 0, 100, "0.1"));
    case "odometer_km":
      return k(s("field_odometer_km"), Y(e, n, r, 0, void 0, "0.1"));
    case "energy_billed_kwh":
      return k(
        s("field_energy_billed_kwh"),
        Y(e, n, r, 0, void 0, "0.001")
      );
    case "cost":
      return k(s("field_cost"), Y(e, n, r, 0, void 0, "0.01"));
    case "charge_type":
      return i.charge_type_source !== "heuristic" ? d : k(
        s("filter_charge_type"),
        o`<select
          @change=${(a) => r(e, a.target.value)}
        >
          <option value="" .selected=${n === ""}>${s("filter_all")}</option>
          <option value="ac" .selected=${n === "ac"}>${s("charge_type_ac")}</option>
          <option value="dc" .selected=${n === "dc"}>${s("charge_type_dc")}</option>
        </select>`
      );
    case "address":
      return k(s("detail_address"), xe(e, n, r));
    case "note":
      return k(s("detail_note"), xe(e, n, r));
    case "provider":
      return k(s("detail_provider"), xe(e, n, r));
    case "plug_end":
      return i.plug_end !== null ? d : k(
        s("detail_plug_end"),
        o`<input
          type="datetime-local"
          .value=${n}
          @input=${(a) => r(e, a.target.value)}
        />`
      );
    case "location_conflict":
      return i.location_conflict ? o`<label class="edit-row edit-check">
        <input
          type="checkbox"
          .checked=${n === "clear"}
          @change=${(a) => r(e, a.target.checked ? "clear" : "")}
        />
        <span>${s("edit_clear_location_conflict")}</span>
      </label>` : d;
    default:
      return d;
  }
}
function at(i, e, t, r, s) {
  return o`<div class="edit-fields">
    ${e.map((n) => _r(i, n, t, r, s))}
  </div>`;
}
function Se(i, e, t, r) {
  return o`<select
    @change=${(s) => t(s.target.value)}
  >
    <option value="" .selected=${e === ""}>${r("edit_select_vehicle")}</option>
    ${i.map(
    (s) => o`<option value=${s.id} .selected=${s.id === e}>
          ${s.name}
        </option>`
  )}
  </select>`;
}
function St(i) {
  const e = {};
  return i.soc_start && (e.soc_start = Number(i.soc_start)), i.soc_end && (e.soc_end = Number(i.soc_end)), i.odometer_km && (e.odometer_km = Number(i.odometer_km)), i.energy_billed_kwh && (e.energy_billed_kwh = Number(i.energy_billed_kwh)), i.cost && (e.cost = Number(i.cost)), i.charge_type && (e.charge_type = i.charge_type), i.address && (e.address = i.address), i.note && (e.note = i.note), i.provider && (e.provider = i.provider), i.plug_end && (e.plug_end = new Date(i.plug_end).toISOString()), i.location_conflict === "clear" && (e.location_conflict = !1), e;
}
function ot(i) {
  return Object.keys(St(i)).length > 0;
}
const pr = x`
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
var gr = Object.defineProperty, f = (i, e, t, r) => {
  for (var s = void 0, n = i.length - 1, a; n >= 0; n--)
    (a = i[n]) && (s = a(e, t, s) || s);
  return s && gr(e, t, s), s;
};
const fr = 600 * 1e3, mr = 4e3, ke = "__create__", vr = "M15.41,16.58L10.83,12L15.41,7.42L14,6L8,12L14,18L15.41,16.58Z", $r = "M8.59,16.58L13.17,12L8.59,7.42L10,6L16,12L10,18L8.59,16.58Z", yr = [
  { id: "overview", label: "view_overview" },
  { id: "detail", label: "view_detail" },
  { id: "correction", label: "view_correction" }
], lt = ["home", "home_no_wallbox", "external"], br = ["ac", "dc", "unknown"], wr = ["complete", "followup_open", "flagged"], xr = [
  { id: "energy", label: "total_energy" },
  { id: "cost", label: "total_cost" },
  { id: "duration", label: "total_duration" }
];
function ct(i) {
  return o`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d=${i} fill="currentColor"></path>
  </svg>`;
}
const g = class Te extends b {
  constructor() {
    super(...arguments), this._years = [], this._vehicles = [], this._failed = !1, this._metric = "energy", this._editingId = null, this._editValues = {}, this._vehicleDraft = {}, this._busyId = null, this._editError = {}, this._creating = !1, this._createValues = {}, this._notice = null, this._mergeSelection = [], this._mergeOdometer = {}, this._mergeConfirming = !1, this._mergeBusy = !1, this._mergeFailed = !1, this._mergeRequest = 0, this._started = !1, this._openRequested = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this._timer = window.setInterval(() => this._refresh(), fr), this.hass && this._watchConnection(this.hass);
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
        ...Ni(/* @__PURE__ */ new Date(), this.hass.config.time_zone),
        ...t,
        filters: { ...de, ...t?.filters }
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
    this._connectionUnsub || (this._connectionUnsub = pe(e, () => this._onReconnect()));
  }
  _onReconnect() {
    const e = this.hass, t = Jt({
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
      this._t = await ie(e);
    } catch (r) {
      this._t = F({}), this._fail(r, t);
      return;
    }
    try {
      this._vehicles = await Ei(e);
    } catch (r) {
      this._fail(r, t);
    }
  }
  async _loadYear(e, t, r) {
    try {
      const s = await Ci(e, t);
      if (this._yearKey === t) {
        this._yearSessions = s.sessions, this._years = s.years;
        const n = nr(this._mergeSelection, s.sessions);
        n.length !== this._mergeSelection.length && (this._mergeSelection = n, this._mergeConfirming = !1, this._checkMerge());
      }
    } catch (s) {
      this._yearKey === t && this._fail(s, r);
    }
  }
  async _loadOpenSessions(e, t) {
    try {
      this._openSessions = await Ai(e);
    } catch (r) {
      this._fail(r, t);
    }
  }
  _setState(e) {
    this._state && (this._state = { ...this._state, ...e }, this.dispatchEvent(new CustomEvent("ev-state-changed", { detail: this._state })));
  }
  _setFilter(e, t) {
    this._state && this._setState({ filters: { ...this._state.filters, [e]: t } });
  }
  _shift(e) {
    this._state && this._setState(Ri(this._state.year, this._state.month, e));
  }
  // The view shown to this user; the correction view only for administrators.
  _view(e) {
    return Ii(e.view, this.hass?.user?.is_admin === !0);
  }
  render() {
    const e = this._state;
    if (!e || !this.hass)
      return d;
    if (this._failed)
      return this._renderError(this._t ?? F({}));
    const t = this._t;
    return t ? o`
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
    const r = this._view(t), s = $t(this.hass?.user?.is_admin === !0);
    return o`<nav class="tabs">
      ${yr.filter((n) => s.includes(n.id)).map(
      (n) => o`<button
          class=${K({ tab: !0, active: n.id === r })}
          aria-current=${n.id === r ? "page" : "false"}
          @click=${() => this._setState({ view: n.id })}
        >
          ${e(n.label)}
        </button>`
    )}
    </nav>`;
  }
  _renderPeriod(e, t) {
    const r = this.hass, s = r.locale.language, n = ee(/* @__PURE__ */ new Date(), r.config.time_zone), a = Yi(this._years, n.year, t.year);
    return o`<div class="period">
      <button class="icon" aria-label=${e("period_previous")} @click=${() => this._shift(-1)}>
        ${ct(vr)}
      </button>
      <select
        aria-label=${e("period_month")}
        @change=${(c) => this._setState({ month: Number(c.target.value) })}
      >
        ${Array.from({ length: 12 }, (c, l) => l + 1).map(
      (c) => o`<option value=${c} .selected=${c === t.month}>
              ${$e(c, s, "long")}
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
        ${ct($r)}
      </button>
    </div>`;
  }
  _renderTiles(e, t) {
    const r = this.hass, s = r.locale.language, n = [
      ["total_energy", w(t.energy_kwh, s, t.energy_is_estimate)],
      ["total_cost", W(t.cost, s, r.config.currency)],
      ["total_duration", C(t.charge_duration_min)],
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
    return we(this._yearSessions ?? [], e.filters);
  }
  _renderOverview(e, t) {
    if (!this._yearSessions)
      return o`<div class="spinner" role="progressbar"></div>`;
    const r = this._filteredYear(t), s = this.hass.config.time_zone, n = Vi(r, s);
    return o`
      ${this._renderTiles(e, n[t.month - 1])}
      ${this._renderChart(e, t, n)}
      ${this._renderYearSummary(e, t, Li(r))}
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
    const t = this.hass, r = t.locale.language;
    switch (this._metric) {
      case "cost":
        return et(e.cost, r, t.config.currency);
      case "duration":
        return tt(e.charge_duration_min);
      default:
        return Qe(e.energy_kwh, r, e.energy_is_estimate);
    }
  }
  _renderChart(e, t, r) {
    const s = this.hass.locale.language, n = Math.max(...r.map((a) => this._metricValue(a)), 0);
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
            ${xr.map(
      (a) => o`<option value=${a.id} .selected=${a.id === this._metric}>
                  ${e(a.label)}
                </option>`
    )}
          </select>
        </label>
      </div>
      <div class="plot">
        ${r.map((a) => {
      const c = n > 0 ? this._metricValue(a) / n * 100 : 0, l = $e(a.month, s, "long"), h = a.count === 0 ? y : this._formatMetric(a);
      return o`<button
            class=${K({ bar: !0, selected: a.month === t.month })}
            title=${`${l}: ${h}`}
            aria-label=${`${l}: ${h}`}
            aria-pressed=${a.month === t.month ? "true" : "false"}
            @click=${() => this._setState({ month: a.month })}
          >
            <span class="fill-area"><span class="fill" style=${`height:${c}%`}></span></span>
            <span class="bar-label muted">${$e(a.month, s, "short")}</span>
            <span class="bar-value">${h}</span>
          </button>`;
    })}
      </div>
    </section>`;
  }
  _renderYearSummary(e, t, r) {
    const s = this.hass, n = s.locale.language, a = [
      ["scope_total", r.all],
      ["scope_internal", r.internal],
      ["scope_external", r.external]
    ], c = [
      ["total_energy", (l) => Qe(l.energy_kwh, n, l.energy_is_estimate)],
      ["total_cost", (l) => et(l.cost, n, s.config.currency)],
      ["total_duration", (l) => tt(l.charge_duration_min)],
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
    const r = this._yearSessions ?? [], s = t.filters, n = [
      ...Bi(this._vehicles, r),
      { value: vt, label: e("unassigned") }
    ], a = [
      { value: ze, label: e("filter_no_card") },
      ...qi(
        this._vehicles.flatMap((c) => c.cards),
        r,
        s.card
      )
    ];
    return o`<div class="filters">
      ${this._renderFilter(e("filter_vehicle"), "vehicle", n, e)}
      ${this._renderFilter(
      e("filter_location"),
      "location",
      lt.map((c) => ({ value: c, label: e(`location_${c}`) })),
      e
    )}
      ${this._renderFilter(
      e("filter_charge_type"),
      "chargeType",
      br.map((c) => ({ value: c, label: e(`charge_type_${c}`) })),
      e
    )}
      ${this._renderFilter(e("filter_card"), "card", a, e)}
      ${this._renderFilter(
      e("filter_status"),
      "status",
      wr.map((c) => ({ value: c, label: e(`status_${c}`) })),
      e
    )}
      ${ji(s) ? o`<button
            class="text reset"
            @click=${() => this._setState({ filters: { ...de } })}
          >
            ${e("filter_reset")}
          </button>` : d}
    </div>`;
  }
  _renderDetail(e, t) {
    if (!this._yearSessions)
      return o`<div class="spinner" role="progressbar"></div>`;
    const r = this.hass.config.time_zone, s = Ee(this._yearSessions, t.month, r), n = we(s, t.filters);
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
  _setDraft(e, t, r) {
    this._editValues = { ...this._editValues, [e]: { ...this._editValues[e], [t]: r } };
  }
  _setVehicleDraft(e, t) {
    this._vehicleDraft = { ...this._vehicleDraft, [e]: t };
  }
  static _omit(e, t) {
    const r = { ...e };
    return delete r[t], r;
  }
  async _run(e, t, r) {
    this._busyId = e;
    try {
      await t(), this._editValues = Te._omit(this._editValues, e), this._editError = Te._omit(this._editError, e), this._editingId === e && (this._editingId = null), this._showNotice(this._t?.("edit_saved") ?? ""), await r();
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
    }, mr);
  }
  async _saveUpdate(e, t) {
    const r = St(this._editValues[e.id] ?? {});
    Object.keys(r).length !== 0 && await this._run(e.id, () => Ti(this.hass, e.id, r), t);
  }
  async _saveVehicle(e, t) {
    const r = this._vehicleDraft[e.id];
    r && await this._run(e.id, () => Ui(this.hass, e.id, r), t);
  }
  async _accept(e, t) {
    await this._run(e.id, () => Pi(this.hass, e.id), t);
  }
  async _resolve(e, t) {
    await this._run(e.id, () => Oi(this.hass, e.id), t);
  }
  async _remove(e, t) {
    window.confirm(this._t?.("edit_delete_confirm") ?? "") && (this._editingId = null, await this._run(
      e.id,
      async () => {
        await Mi(this.hass, e.id);
      },
      t
    ));
  }
  // The open follow-ups over all years, independent of the chosen month and
  // the filters, at the top of the correction view.
  _renderFollowup(e, t) {
    const r = this._openSessions;
    return o`<section class="followup-section">
      <h3>${e("view_followup")}</h3>
      ${r ? r.length === 0 ? o`<div class="message">${e("followup_empty")}</div>` : o`<div class="followup-list">
              ${r.map((s) => this._renderFollowupRow(s, e, t))}
            </div>` : o`<div class="spinner" role="progressbar"></div>`}
    </section>`;
  }
  _renderFollowupRow(e, t, r) {
    const s = this.hass, n = s.locale.language, a = s.config.time_zone, c = hr(e), l = this._editValues[e.id] ?? {}, h = this._busyId === e.id, p = this._editError[e.id];
    return o`<div class="followup-row">
      <div class="followup-head">
        <span class=${K({ vehicle: !0, unassigned: e.vehicle_id === null })}
          >${Ae(e, t)}</span
        >
        <span class="muted">${N(e.plug_start, n, a)}</span>
        <span class="chip">${t(`location_${e.location}`)}</span>
        ${e.status === "flagged" ? o`<span class="chip alert">${t("status_flagged")}</span>` : d}
        ${e.identification_conflict ? o`<span class="chip alert">${t("flag_identification_conflict")}</span>` : d}
      </div>
      ${e.open_fields.includes("vehicle_id") ? o`<div class="edit-vehicle">
            ${Se(
      this._vehicles,
      this._vehicleDraft[e.id] ?? "",
      (u) => this._setVehicleDraft(e.id, u),
      t
    )}
            <button
              class="text"
              ?disabled=${h || !this._vehicleDraft[e.id]}
              @click=${() => this._saveVehicle(e, r)}
            >
              ${t("edit_assign_vehicle")}
            </button>
          </div>` : d}
      ${c.length > 0 ? at(
      e,
      c,
      l,
      (u, $) => this._setDraft(e.id, u, $),
      t
    ) : d}
      <div class="edit-actions">
        ${c.length > 0 ? o`<button
              class="text"
              ?disabled=${h || !ot(l)}
              @click=${() => this._saveUpdate(e, r)}
            >
              ${t("edit_save")}
            </button>` : d}
        ${st(e) ? o`<button class="text" ?disabled=${h} @click=${() => this._resolve(e, r)}>
              ${t("edit_resolve_flag")}
            </button>` : d}
        ${nt(e) ? o`<button class="text" ?disabled=${h} @click=${() => this._accept(e, r)}>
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
    const r = {
      location: t.location,
      plug_start: new Date(t.plug_start).toISOString(),
      plug_end: new Date(t.plug_end).toISOString()
    };
    t.vehicle_id && (r.vehicle_id = t.vehicle_id), t.soc_start && (r.soc_start = Number(t.soc_start)), t.soc_end && (r.soc_end = Number(t.soc_end)), t.odometer_km && (r.odometer_km = Number(t.odometer_km)), t.energy_billed_kwh && (r.energy_billed_kwh = Number(t.energy_billed_kwh)), t.charge_type && (r.charge_type = t.charge_type), t.cost && (r.cost = Number(t.cost)), t.address && (r.address = t.address), t.note && (r.note = t.note), t.provider && (r.provider = t.provider), await this._run(ke, () => Di(this.hass, r), e), this._creating = !1, this._createValues = {};
  }
  _renderCorrection(e, t) {
    if (!this._yearSessions)
      return o`<div class="spinner" role="progressbar"></div>`;
    const r = this.hass.config.time_zone, s = Ee(this._yearSessions, t.month, r), n = we(s, t.filters), a = async () => {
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
  _renderCorrectionTable(e, t, r) {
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
      ${e.map((s) => this._renderCorrectionRow(s, t, r))}
    </div>`;
  }
  _renderCorrectionRow(e, t, r) {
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
          @click=${() => this._remove(e, r)}
        >
          ${t("edit_delete")}
        </button>
        ${n ? o`<span class="edit-message error">${n}</span>` : d}
      </div>
      ${s ? this._renderCorrectionForm(e, t, r) : d}
    </div>`;
  }
  _renderCorrectionForm(e, t, r) {
    const s = this._editValues[e.id] ?? {}, n = this._busyId === e.id, a = ur(e), c = this._vehicleDraft[e.id] ?? e.vehicle_id ?? "";
    return o`<div class="edit-form">
      <div class="edit-vehicle">
        ${Se(
      this._vehicles,
      c,
      (l) => this._setVehicleDraft(e.id, l),
      t
    )}
        <button
          class="text"
          ?disabled=${n || !c || c === e.vehicle_id}
          @click=${() => this._saveVehicle(e, r)}
        >
          ${t("edit_assign_vehicle")}
        </button>
      </div>
      ${at(
      e,
      a,
      s,
      (l, h) => this._setDraft(e.id, l, h),
      t
    )}
      <div class="edit-actions">
        <button
          class="text"
          ?disabled=${n || !ot(s)}
          @click=${() => this._saveUpdate(e, r)}
        >
          ${t("edit_save")}
        </button>
        ${st(e) ? o`<button class="text" ?disabled=${n} @click=${() => this._resolve(e, r)}>
              ${t("edit_resolve_flag")}
            </button>` : d}
        ${nt(e) ? o`<button class="text" ?disabled=${n} @click=${() => this._accept(e, r)}>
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
    this._mergeSelection = sr(this._mergeSelection, e), this._mergeConfirming = !1, this._checkMerge();
  }
  _setMergeOdometer(e, t) {
    this._mergeOdometer = { ...this._mergeOdometer, [e]: t }, this._mergeConfirming = !1, this._checkMerge();
  }
  _mergeOdometerPayload() {
    const e = rt(this._mergeSelection, this._yearSessions ?? []);
    return ar(e, this._mergeOdometer);
  }
  // Asks the server whether the selection may be merged and what the result
  // would be. Only the answer to the latest request is kept.
  async _checkMerge() {
    const e = ++this._mergeRequest;
    if (this._mergeCheck = void 0, this._mergeFailed = !1, !(this._mergeSelection.length === 0 || !this.hass))
      try {
        const t = await it(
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
      await it(this.hass, this._mergeSelection, this._mergeOdometerPayload(), !1), this._editingId = null, this._resetMerge(), await e();
    } catch (t) {
      console.error("ev_charging: merging failed", t), this._mergeConfirming = !1, this._mergeFailed = !0;
    } finally {
      this._mergeBusy = !1;
    }
  }
  _renderMergeBar(e, t) {
    const r = this._mergeSelection;
    if (r.length === 0)
      return d;
    const s = this.hass, n = s.locale.language, a = s.config.time_zone, c = rt(r, this._yearSessions ?? []), l = this._mergeCheck, h = l && l.violations.length === 0 ? l.session : null, p = this._mergeBusy;
    return o`<div class="edit-form merge">
      <div class="edit-actions">
        <span>${e("merge_selected", { count: r.length })}</span>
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
        date: N(u.plug_start, n, a)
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
    const r = this._createValues, s = (l, h) => {
      this._createValues = { ...this._createValues, [l]: h };
    }, n = this._busyId === ke, a = this._editError[ke], c = !!(r.location && r.plug_start && r.plug_end);
    return o`<div class="edit-form">
      <div class="edit-fields">
        <label class="edit-row">
          <span class="muted">${e("filter_location")}</span>
          <select @change=${(l) => s("location", l.target.value)}>
            <option value="" .selected=${!r.location}>${e("filter_all")}</option>
            ${lt.map(
      (l) => o`<option value=${l} .selected=${r.location === l}>
                  ${e(`location_${l}`)}
                </option>`
    )}
          </select>
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_plug_start")}</span>
          <input
            type="datetime-local"
            .value=${r.plug_start ?? ""}
            @input=${(l) => s("plug_start", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_plug_end")}</span>
          <input
            type="datetime-local"
            .value=${r.plug_end ?? ""}
            @input=${(l) => s("plug_end", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("filter_vehicle")}</span>
          ${Se(
      this._vehicles,
      r.vehicle_id ?? "",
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
            .value=${r.soc_start ?? ""}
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
            .value=${r.soc_end ?? ""}
            @input=${(l) => s("soc_end", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_odometer_km")}</span>
          <input
            type="number"
            min="0"
            step="0.1"
            .value=${r.odometer_km ?? ""}
            @input=${(l) => s("odometer_km", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_energy_billed_kwh")}</span>
          <input
            type="number"
            min="0"
            step="0.001"
            .value=${r.energy_billed_kwh ?? ""}
            @input=${(l) => s("energy_billed_kwh", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("filter_charge_type")}</span>
          <select
            @change=${(l) => s("charge_type", l.target.value)}
          >
            <option value="" .selected=${!r.charge_type}>${e("filter_all")}</option>
            <option value="ac" .selected=${r.charge_type === "ac"}>${e("charge_type_ac")}</option>
            <option value="dc" .selected=${r.charge_type === "dc"}>${e("charge_type_dc")}</option>
          </select>
        </label>
        <label class="edit-row">
          <span class="muted">${e("field_cost")}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            .value=${r.cost ?? ""}
            @input=${(l) => s("cost", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_address")}</span>
          <input
            type="text"
            .value=${r.address ?? ""}
            @input=${(l) => s("address", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_provider")}</span>
          <input
            type="text"
            .value=${r.provider ?? ""}
            @input=${(l) => s("provider", l.target.value)}
          />
        </label>
        <label class="edit-row">
          <span class="muted">${e("detail_note")}</span>
          <input
            type="text"
            .value=${r.note ?? ""}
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
  _renderFilter(e, t, r, s) {
    const n = this._state.filters[t];
    return o`<label class="filter">
      <span class="muted">${e}</span>
      <select
        @change=${(a) => this._setFilter(t, a.target.value)}
      >
        <option value="" .selected=${n === ""}>${s("filter_all")}</option>
        ${r.map(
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
      ${e.map((r) => this._renderSession(r, t))}
    </div>`;
  }
  _renderSession(e, t, r = !1) {
    const s = this.hass, n = s.locale.language, a = s.config.time_zone, c = e.vehicle_id === null;
    return o`<details class="session" ?open=${r}>
      <summary>
        <span class="c-date">${N(e.plug_start, n, a)}</span>
        <span class=${K({ "c-vehicle": !0, vehicle: !0, unassigned: c })}
          >${Ae(e, t)}</span
        >
        <span class="c-location"><span class="chip">${t(`location_${e.location}`)}</span></span>
        <span class="c-type"><span class="chip">${t(`charge_type_${e.charge_type}`)}</span></span>
        <span class="c-energy num"
          >${w(e.energy_kwh, n, e.energy_is_estimate)}</span
        >
        <span class="c-cost num">${W(e.cost, n, s.config.currency)}</span>
        <span class="c-duration num">${C(e.charge_duration_min)}</span>
        <span class="c-status">
          ${e.status === "complete" ? d : o`<span class="chip warn">${t(`status_${e.status}`)}</span>`}
          ${e.location_conflict ? o`<span class="chip alert">${t("flag_location_conflict")}</span>` : d}
          ${e.identification_conflict ? o`<span class="chip alert">${t("flag_identification_conflict")}</span>` : d}
          ${e.energy_unallocated_kwh > 0 ? o`<span class="chip warn">${t("flag_unallocated_energy")}</span>` : d}
        </span>
      </summary>
      ${bt(e, t, s)}
    </details>`;
  }
  static {
    this.styles = [
      P,
      wt,
      pr,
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
f([
  v({ attribute: !1 })
], g.prototype, "hass");
f([
  v({ attribute: !1 })
], g.prototype, "initialState");
f([
  _()
], g.prototype, "_state");
f([
  _()
], g.prototype, "_t");
f([
  _()
], g.prototype, "_yearSessions");
f([
  _()
], g.prototype, "_years");
f([
  _()
], g.prototype, "_vehicles");
f([
  _()
], g.prototype, "_failed");
f([
  _()
], g.prototype, "_metric");
f([
  _()
], g.prototype, "_openSessions");
f([
  _()
], g.prototype, "_editingId");
f([
  _()
], g.prototype, "_editValues");
f([
  _()
], g.prototype, "_vehicleDraft");
f([
  _()
], g.prototype, "_busyId");
f([
  _()
], g.prototype, "_editError");
f([
  _()
], g.prototype, "_creating");
f([
  _()
], g.prototype, "_createValues");
f([
  _()
], g.prototype, "_notice");
f([
  _()
], g.prototype, "_mergeSelection");
f([
  _()
], g.prototype, "_mergeOdometer");
f([
  _()
], g.prototype, "_mergeCheck");
f([
  _()
], g.prototype, "_mergeConfirming");
f([
  _()
], g.prototype, "_mergeBusy");
f([
  _()
], g.prototype, "_mergeFailed");
let Sr = g;
var kr = Object.defineProperty, ge = (i, e, t, r) => {
  for (var s = void 0, n = i.length - 1, a; n >= 0; n--)
    (a = i[n]) && (s = a(e, t, s) || s);
  return s && kr(e, t, s), s;
};
const Cr = "M3,6H21V8H3V6M3,11H21V13H3V11M3,16H21V18H3V16Z";
class se extends b {
  constructor() {
    super(...arguments), this.narrow = !1;
  }
  willUpdate() {
    this._initialState === void 0 && (this._initialState = Fi(this.route?.path ?? "", window.location.search));
  }
  _toggleMenu() {
    this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: !0, composed: !0 }));
  }
  _onStateChanged(e) {
    const t = this.route?.prefix ?? `/${this.panel?.url_path ?? ""}`;
    window.history.replaceState(window.history.state, "", `${t}${zi(e.detail)}`);
  }
  render() {
    return o`
      <header>
        ${this.narrow ? o`<button class="menu" @click=${() => this._toggleMenu()}>
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                <path d=${Cr} fill="currentColor"></path>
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
      P,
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
ge([
  v({ attribute: !1 })
], se.prototype, "hass");
ge([
  v({ type: Boolean })
], se.prototype, "narrow");
ge([
  v({ attribute: !1 })
], se.prototype, "route");
ge([
  v({ attribute: !1 })
], se.prototype, "panel");
var Er = Object.defineProperty, kt = (i, e, t, r) => {
  for (var s = void 0, n = i.length - 1, a; n >= 0; n--)
    (a = i[n]) && (s = a(e, t, s) || s);
  return s && Er(e, t, s), s;
};
class Fe extends b {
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
      P,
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
kt([
  v({ attribute: !1 })
], Fe.prototype, "hass");
kt([
  v({ type: Boolean, reflect: !0, attribute: "is-panel" })
], Fe.prototype, "isPanel");
var Ar = Object.defineProperty, He = (i, e, t, r) => {
  for (var s = void 0, n = i.length - 1, a; n >= 0; n--)
    (a = i[n]) && (s = a(e, t, s) || s);
  return s && Ar(e, t, s), s;
};
class fe extends b {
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
    const r = this.hass, s = r.locale.language, n = e.soc_start !== null && e.soc_end !== null ? `${T(e.soc_start, s)} → ${T(e.soc_end, s)}` : d;
    return o`<li>
      <details>
        <summary>
          <div class="line">
            <span class=${K({ vehicle: !0, unassigned: e.vehicle_id === null })}
              >${Ae(e, t)}</span
            >
            <span class="muted"
              >${N(e.plug_start, s, r.config.time_zone)}</span
            >
          </div>
          <div class="line">
            <span>
              ${w(e.energy_kwh, s, e.energy_is_estimate)} ·
              ${W(e.cost, s, r.config.currency)} ·
              ${C(e.charge_duration_min)}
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
        ${bt(e, t, r)}
      </details>
    </li>`;
  }
  static {
    this.styles = [
      P,
      wt,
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
He([
  v({ attribute: !1 })
], fe.prototype, "hass");
He([
  v({ attribute: !1 })
], fe.prototype, "t");
He([
  v({ attribute: !1 })
], fe.prototype, "sessions");
var Tr = Object.defineProperty, U = (i, e, t, r) => {
  for (var s = void 0, n = i.length - 1, a; n >= 0; n--)
    (a = i[n]) && (s = a(e, t, s) || s);
  return s && Tr(e, t, s), s;
};
const V = 3, Ve = 20, Mr = 600 * 1e3;
function Ct(i) {
  return Number.isInteger(i) && i >= 1 && i <= Ve;
}
class B extends b {
  constructor() {
    super(...arguments), this._config = {}, this._failed = !1, this._started = !1;
  }
  setConfig(e) {
    if (!Ct(e.count ?? V))
      throw new Error(`count must be a whole number from 1 to ${Ve}`);
    this._config = e, this._started && this.hass && this._load(this.hass, !0);
  }
  getCardSize() {
    return 1 + (this._config.count ?? V) * 2;
  }
  static getStubConfig() {
    return { count: V };
  }
  static getConfigElement() {
    return document.createElement("ev-charging-recent-card-editor");
  }
  connectedCallback() {
    super.connectedCallback(), this._timer = window.setInterval(() => {
      this.hass && this._started && !this._failed && this._load(this.hass, !0);
    }, Mr), this.hass && this._watchConnection(this.hass);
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
    this._connectionUnsub || (this._connectionUnsub = pe(e, () => {
      this._failed && this._retry();
    }));
  }
  async _start(e) {
    try {
      this._t = await ie(e);
    } catch (t) {
      console.error("ev_charging: loading translations failed", t), this._t = F({}), this._failed = !0;
      return;
    }
    await this._load(e, !1);
  }
  async _load(e, t) {
    try {
      this._sessions = await mt(e, { limit: this._config.count ?? V }), this._failed = !1;
    } catch (r) {
      console.error("ev_charging: loading sessions failed", r), t || (this._failed = !0);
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
      P,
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
  v({ attribute: !1 })
], B.prototype, "hass");
U([
  _()
], B.prototype, "_config");
U([
  _()
], B.prototype, "_t");
U([
  _()
], B.prototype, "_sessions");
U([
  _()
], B.prototype, "_failed");
class me extends b {
  constructor() {
    super(...arguments), this._config = {}, this._started = !1;
  }
  setConfig(e) {
    this._config = e;
  }
  willUpdate(e) {
    e.has("hass") && this.hass && !this._started && (this._started = !0, ie(this.hass).then(
      (t) => this._t = t,
      () => this._t = F({})
    ));
  }
  _changed(e) {
    const t = Number(e.target.value);
    if (!Ct(t)) {
      e.target.value = String(this._config.count ?? V);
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
        max=${Ve}
        step="1"
        .value=${String(this._config.count ?? V)}
        @change=${(t) => this._changed(t)}
      />
    </label>` : o``;
  }
  static {
    this.styles = [
      P,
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
  v({ attribute: !1 })
], me.prototype, "hass");
U([
  _()
], me.prototype, "_config");
U([
  _()
], me.prototype, "_t");
function Pr(i, e) {
  let t = !0;
  for (const [r, s] of e)
    if (!i.get(r)) {
      try {
        i.define(r, s);
      } catch {
      }
      i.get(r) || (t = !1);
    }
  return t;
}
function Or(i, e = {}) {
  const t = e.registry ?? (() => window.customElements);
  let r = !1;
  const s = () => {
    !Pr(t(), i) && !r && (r = !0, e.onIncomplete?.());
  };
  s();
  const n = setInterval(s, e.intervalMs ?? 2e3);
  return () => clearInterval(n);
}
Or(
  [
    ["ev-charging-panel-view", Sr],
    ["ev-charging-session-list", fe],
    ["ev-charging-panel", se],
    ["ev-charging-panel-card", Fe],
    ["ev-charging-recent-card", B],
    ["ev-charging-recent-card-editor", me],
    ["ev-charging-live-card", E],
    ["ev-charging-month-card", j]
  ],
  {
    onIncomplete: () => console.warn("ev_charging: the element registry of this page refuses the cards")
  }
);
const he = window;
he.customCards = he.customCards ?? [];
for (const i of [
  "ev-charging-panel-card",
  "ev-charging-recent-card",
  "ev-charging-live-card",
  "ev-charging-month-card"
])
  he.customCards.some((e) => e.type === i) || he.customCards.push({ type: i, name: i });
