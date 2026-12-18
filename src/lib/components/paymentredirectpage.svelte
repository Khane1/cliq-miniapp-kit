<script>
    import { onDestroy, onMount } from "svelte";
    import { clearCart, isCartOpen } from "$lib/cart.js";
    import { STORE_NAME } from "$lib/config.js";
    import {
        formatUGX,
        normalizePaymentStatus,
        optimizeImage,
        variantText,
    } from "$lib/format.js";
    import { db } from "$lib/firebase.js";
    import { doc, onSnapshot } from "firebase/firestore";
    import {
        Check,
        Loader2,
        AlertCircle,
        XCircle,
        Ticket,
    } from "lucide-svelte";

    let { data } = $props();

    let liveOrder = $state(null);
    let liveStatus = $state(null);

    let order = $derived(liveOrder ?? data.order);
    let paymentStatus = $derived(
        liveStatus ??
            normalizePaymentStatus(
                data.paymentStatus ||
                    order?.paymentStatus ||
                    order?.status ||
                    "pending",
            ),
    );

    let unsubOrder = null;

    $effect(() => {
        if (paymentStatus === "paid") {
            clearCart();
        }
    });

    onMount(() => {
        if (paymentStatus === "paid") {
            clearCart();
        }
        if (order?.id && paymentStatus === "pending") {
            unsubOrder = onSnapshot(doc(db, "orders", order.id), (snap) => {
                if (!snap.exists()) return;
                const fresh = { id: snap.id, ...snap.data() };
                liveOrder = fresh;
                liveStatus = normalizePaymentStatus(
                    fresh.paymentStatus || fresh.status,
                );
            });
        }
    });

    onDestroy(() => {
        unsubOrder?.();
    });

    function retryFromCart() {
        isCartOpen.set(true);
    }
</script>

<svelte:head>
    <title>Order status · {STORE_NAME}</title>
</svelte:head>

<div class="mx-auto max-w-xl py-8 sm:py-12">
    <div class="rounded-2xl border border-line bg-white p-6 sm:p-8">
        {#if paymentStatus === "paid"}
            <div class="flex flex-col items-center text-center">
                <span
                    class="grid h-12 w-12 place-items-center rounded-full bg-emerald-100 text-emerald-700"
                >
                    <Check class="h-6 w-6" />
                </span>
                <h1 class="mt-4 text-2xl font-semibold tracking-tight">
                    Payment confirmed
                </h1>
                <p class="mt-1 text-sm text-neutral-500">
                    Thank you for your order. We'll call you shortly to confirm
                    delivery details.
                </p>
            </div>
        {:else if paymentStatus === "failed" || paymentStatus === "cancelled"}
            <div class="flex flex-col items-center text-center">
                <span
                    class="grid h-12 w-12 place-items-center rounded-full bg-red-100 text-red-600"
                >
                    <XCircle class="h-6 w-6" />
                </span>
                <h1 class="mt-4 text-2xl font-semibold tracking-tight">
                    {paymentStatus === "cancelled"
                        ? "Payment cancelled"
                        : "Payment failed"}
                </h1>
                <p class="mt-1 text-sm text-neutral-500">
                    Your payment was not completed. Your cart items are still
                    saved if you'd like to try again.
                </p>
            </div>
        {:else if data.found || data.transactionId || data.orderId}
            <div class="flex flex-col items-center text-center">
                <span
                    class="grid h-12 w-12 place-items-center rounded-full bg-amber-100 text-amber-700"
                >
                    <Loader2 class="h-6 w-6 animate-spin" />
                </span>
                <h1 class="mt-4 text-2xl font-semibold tracking-tight">
                    Confirming your payment…
                </h1>
                <p class="mt-1 text-sm text-neutral-500">
                    Approve the payment prompt if you haven't already. This page
                    updates automatically.
                </p>
            </div>
        {:else}
            <div class="flex flex-col items-center text-center">
                <span
                    class="grid h-12 w-12 place-items-center rounded-full bg-surface text-neutral-500"
                >
                    <AlertCircle class="h-6 w-6" />
                </span>
                <h1 class="mt-4 text-2xl font-semibold tracking-tight">
                    No payment details found
                </h1>
                <p class="mt-1 text-sm text-neutral-500">
                    We couldn't find an order matching this redirect link.
                </p>
            </div>
        {/if}

        {#if order || data.orderId || data.transactionId}
            <dl class="mt-6 divide-y divide-line border-y border-line text-sm">
                {#if order?.orderId || data.orderId}
                    <div class="flex justify-between gap-4 py-3">
                        <dt class="text-neutral-500">Order</dt>
                        <dd class="font-semibold">
                            {order?.orderId || data.orderId}
                        </dd>
                    </div>
                {/if}
                {#if data.transactionId || order?.transactionId}
                    <div class="flex justify-between gap-4 py-3">
                        <dt class="text-neutral-500">Transaction ID</dt>
                        <dd class="font-mono text-xs">
                            {data.transactionId || order?.transactionId}
                        </dd>
                    </div>
                {/if}
                <div class="flex justify-between gap-4 py-3">
                    <dt class="text-neutral-500">Payment status</dt>
                    <dd class="font-medium capitalize">{paymentStatus}</dd>
                </div>
                {#if order?.customer?.address}
                    <div class="flex justify-between gap-4 py-3">
                        <dt class="text-neutral-500">Delivery address</dt>
                        <dd class="text-right font-medium">
                            {order.customer.address}
                        </dd>
                    </div>
                {/if}
            </dl>
        {/if}

        {#if order?.items?.length}
            <ul class="mt-5 divide-y divide-line">
                {#each order.items as item}
                    <li
                        class="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                        <div class="flex min-w-0 items-center gap-3">
                            {#if item.imageUrl}
                                <img
                                    src={optimizeImage(item.imageUrl, 100)}
                                    alt=""
                                    class="h-10 w-10 shrink-0 rounded-md border border-line bg-surface object-contain p-1"
                                />
                            {:else}
                                <span
                                    class="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-line bg-surface text-neutral-400"
                                >
                                    <Ticket class="h-4 w-4" />
                                </span>
                            {/if}
                            <div class="min-w-0">
                                <p class="truncate font-medium">{item.title}</p>
                                <p class="text-xs text-neutral-500">
                                    {#if variantText(item)}{variantText(item)} ·
                                    {/if}Qty {item.quantity}
                                </p>
                            </div>
                        </div>
                        <span class="shrink-0 font-semibold">
                            {formatUGX(item.price * item.quantity)}
                        </span>
                    </li>
                {/each}
            </ul>
            <div
                class="mt-3 flex items-center justify-between border-t border-line pt-4"
            >
                <span class="text-sm text-neutral-500">Total</span>
                <span class="text-lg font-semibold">
                    {formatUGX(order.totalAmount)}
                </span>
            </div>
        {/if}

        <div class="mt-6 flex flex-wrap gap-2">
            {#if paymentStatus === "failed" || paymentStatus === "cancelled"}
                <button
                    type="button"
                    onclick={retryFromCart}
                    class="h-11 flex-1 rounded-lg bg-ink px-5 text-sm font-semibold text-white hover:bg-ink-soft"
                >
                    Try again
                </button>
            {/if}
            <a
                href="/"
                class="flex h-11 flex-1 items-center justify-center rounded-lg {paymentStatus ===
                    'failed' || paymentStatus === 'cancelled'
                    ? 'border border-line hover:bg-surface'
                    : 'bg-ink text-white hover:bg-ink-soft'} px-5 text-sm font-semibold"
            >
                Continue shopping
            </a>

            <a
                href="/orders"
                class="flex h-11 items-center justify-center rounded-lg border border-line px-5 text-sm font-semibold hover:bg-surface"
            >
                My orders
            </a>
        </div>
    </div>
</div>
