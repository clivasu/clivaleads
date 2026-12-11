// Cria (ou confere) na Stripe tudo que a cobrança da Cliva precisa: produtos +
// preços mensais em real, dólar e euro, cupom CLIVA10, portal do cliente (um
// por moeda) e webhook. Pode rodar mais de uma vez: o que já existe é
// reaproveitado.
//
// Preço que mudou: o novo é criado e recebe o apelido (lookup_key), e o antigo
// é desativado para novas vendas. Quem já assinava continua pagando o antigo.
//
// Uso:
//   node scripts/stripe-setup.mjs --simular     (só mostra o que faria)
//   node scripts/stripe-setup.mjs               (faz de verdade)
//
// A chave secreta é pedida na hora e não aparece na tela nem fica salva. Se
// preferir, use as variáveis STRIPE_SECRET_KEY e STRIPE_ACCOUNT_ID.
// Opcionais: WEBHOOK_URL=https://cliva.me/api/stripe/webhook
//            WEBHOOK_SECRET_FILE=/caminho/seguro/whsec.txt
import Stripe from "stripe";
import { writeFileSync } from "node:fs";
import { CURRENCIES, PLANS, lookupKey } from "./stripe-plans.mjs";

const SIMULAR = process.argv.includes("--simular");
const COUPON_ID = "CLIVA10";
const EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
];

// Lê a chave sem mostrar na tela.
function askSecret(label) {
  if (!process.stdin.isTTY) throw new Error("Defina STRIPE_SECRET_KEY ou rode em um terminal.");
  return new Promise((resolve, reject) => {
    process.stdout.write(label);
    let typed = "";
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0003") {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off("data", onData);
          process.stdout.write("\n");
          if (ch === "\u0003") reject(new Error("Cancelado."));
          else resolve(typed.trim());
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          if (typed) process.stdout.write("\b \b");
          typed = typed.slice(0, -1);
        } else {
          typed += ch;
          process.stdout.write("•"); // mostra que a chave entrou, sem revelar
        }
      }
    };
    process.stdin.on("data", onData);
  });
}

const key = process.env.STRIPE_SECRET_KEY || (await askSecret("Cole a chave secreta da Stripe (conta Cliva) e aperte Enter: "));
if (!/^(sk|rk)_/.test(key)) throw new Error("Essa não parece uma chave secreta da Stripe (ela começa com sk_ ou rk_).");
const stripe = new Stripe(key, process.env.STRIPE_ACCOUNT_ID ? { stripeContext: process.env.STRIPE_ACCOUNT_ID } : {});

const log = (...a) => console.log("•", ...a);
const SYMBOL = { brl: "R$", usd: "US$", eur: "€" };
const money = (cents, currency) => `${SYMBOL[currency]} ${(cents / 100).toFixed(2)}`;

// 0) Conta certa? -------------------------------------------------------------
// Só mexe em conta que já tem a Cliva, para nunca criar preço em outro projeto.
const known = (await stripe.prices.list({ lookup_keys: PLANS.map((p) => p.lookup), limit: 10 })).data;
if (known.length === 0 && !process.argv.includes("--conta-nova")) {
  throw new Error("Esta conta da Stripe não tem nenhum plano da Cliva. Confira se a chave é da conta Cliva (para uma conta nova, use --conta-nova).");
}
log(`Conta da Cliva encontrada (${key.includes("_test_") ? "modo de teste" : "modo real"})${SIMULAR ? ". Simulação: nada será alterado." : ""}`);

// 1) Produtos e preços -------------------------------------------------------
const prices = {}; // prices[plano][moeda]
for (const p of PLANS) {
  prices[p.key] = {};
  let product = null;
  for (const currency of CURRENCIES) {
    const cents = p.prices[currency];
    const lookup = lookupKey(p, currency);
    const found = (await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1, expand: ["data.product"] })).data[0];
    if (found?.product && typeof found.product === "object") product ??= found.product;
    if (found && found.unit_amount === cents && found.currency === currency) {
      prices[p.key][currency] = found;
      log(`${p.name}: ${money(cents, currency)} já existe (${found.id})`);
      continue;
    }
    if (SIMULAR) {
      log(`${p.name}: ${found ? `trocaria ${money(found.unit_amount, currency)} por ${money(cents, currency)}` : `criaria ${money(cents, currency)}`}`);
      continue;
    }
    if (!product) {
      const search = await stripe.products.search({ query: `metadata['cliva_plan']:'${p.key}' AND active:'true'` });
      product = search.data[0] ?? await stripe.products.create({
        name: p.name, description: p.desc, metadata: { app: "cliva", cliva_plan: p.key },
      });
    }
    const price = await stripe.prices.create({
      product: product.id,
      currency,
      unit_amount: cents,
      recurring: { interval: "month" },
      lookup_key: lookup,
      transfer_lookup_key: true, // se já havia preço antigo com esse lookup, ele passa para o novo
      nickname: `${p.name} mensal (${currency.toUpperCase()})`,
      // A etiqueta cliva_plan mantém o plano reconhecível quando este preço
      // for substituído e perder o apelido (ver planFromPrice em lib/plans.ts).
      metadata: { app: "cliva", cliva_plan: p.key },
    });
    if (found) {
      // A Stripe não deixa desativar o preço padrão do produto: passa o posto antes.
      if (product.default_price === found.id) await stripe.products.update(product.id, { default_price: price.id });
      await stripe.prices.update(found.id, { active: false });
    }
    prices[p.key][currency] = { ...price, product };
    log(`${p.name}: preço criado, ${money(cents, currency)} (${price.id})`);
  }
}
if (SIMULAR) {
  log("Simulação concluída. Rode sem --simular para aplicar.");
  process.exit(0);
}
const productOf = (p) => { const x = prices[p.key].brl.product; return typeof x === "string" ? x : x.id; };
const productIds = PLANS.map(productOf);

// 2) Cupom CLIVA10: 10% por 2 meses, só na primeira compra -------------------
let coupon = await stripe.coupons.retrieve(COUPON_ID).catch(() => null);
if (!coupon) {
  coupon = await stripe.coupons.create({
    id: COUPON_ID,
    name: "CLIVA10 · 10% por 2 meses",
    percent_off: 10,
    duration: "repeating",
    duration_in_months: 2,
    applies_to: { products: productIds },
    metadata: { app: "cliva" },
  });
  log("Cupom CLIVA10 criado");
} else log("Cupom CLIVA10 já existe");

const promo = (await stripe.promotionCodes.list({ code: COUPON_ID, active: true, limit: 1 })).data[0];
if (!promo) {
  await stripe.promotionCodes.create({
    promotion: { type: "coupon", coupon: COUPON_ID },
    code: COUPON_ID,
    restrictions: { first_time_transaction: true },
    metadata: { app: "cliva" },
  });
  log("Código promocional CLIVA10 criado (só primeira compra)");
} else log("Código promocional CLIVA10 já existe");

// 3) Portal do cliente: um por moeda, porque a assinatura não muda de moeda ---
const configs = (await stripe.billingPortal.configurations.list({ active: true, limit: 100 })).data.filter((c) => c.metadata?.app === "cliva");
for (const currency of CURRENCIES) {
  const portal = {
    business_profile: { headline: "Cliva" },
    features: {
      customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: {
        enabled: true, mode: "at_period_end",
        cancellation_reason: { enabled: true, options: ["too_expensive", "missing_features", "switched_service", "unused", "other"] },
      },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price"],
        // Cobra na hora só a diferença, já descontado o que a pessoa pagou e
        // ainda não usou. A data de renovação não muda.
        proration_behavior: "always_invoice",
        // Trocar de plano durante o teste grátis não encerra o teste.
        trial_update_behavior: "continue_trial",
        products: PLANS.map((p) => ({ product: productOf(p), prices: [prices[p.key][currency].id] })),
      },
    },
    default_return_url: process.env.PORTAL_RETURN_URL ?? "https://cliva.me/settings",
    metadata: { app: "cliva", currency },
  };
  // O portal antigo (sem moeda na etiqueta) vira o do real.
  const existing = configs.find((c) => c.metadata?.currency === currency)
    ?? (currency === "brl" ? configs.find((c) => !c.metadata?.currency) : undefined);
  if (existing) {
    await stripe.billingPortal.configurations.update(existing.id, portal);
    log(`Portal do cliente em ${currency.toUpperCase()} atualizado (${existing.id})`);
  } else {
    const c = await stripe.billingPortal.configurations.create(portal);
    log(`Portal do cliente em ${currency.toUpperCase()} criado (${c.id})`);
  }
}

// 4) Webhook ------------------------------------------------------------------
const url = process.env.WEBHOOK_URL;
if (url) {
  const hooks = await stripe.webhookEndpoints.list({ limit: 100 });
  const hook = hooks.data.find((h) => h.url === url);
  if (hook) {
    await stripe.webhookEndpoints.update(hook.id, { enabled_events: EVENTS });
    log(`Webhook já existe (${hook.id}); eventos atualizados. O segredo não muda.`);
  } else {
    const h = await stripe.webhookEndpoints.create({ url, enabled_events: EVENTS, description: "Cliva: assinaturas", metadata: { app: "cliva" } });
    if (process.env.WEBHOOK_SECRET_FILE) {
      writeFileSync(process.env.WEBHOOK_SECRET_FILE, h.secret, { mode: 0o600 });
      log(`Webhook criado (${h.id}); segredo salvo em WEBHOOK_SECRET_FILE`);
    } else {
      log(`Webhook criado (${h.id}). Copie o segredo no painel da Stripe.`);
    }
  }
}

log("Pronto.");
