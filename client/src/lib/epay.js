const sdkUrl = "https://test-epay.epayment.kz/payform/payment-api.js";
let loading;

function loadEpay() {
  if (window.halyk?.pay) return Promise.resolve(window.halyk);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timer = window.setTimeout(fail, 10000);

    function fail() {
      window.clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error("Could not load the Halyk ePay payment page. Try again."));
    }

    script.src = sdkUrl;
    script.onload = () => {
      if (!window.halyk?.pay) return fail();
      window.clearTimeout(timer);
      resolve(window.halyk);
    };
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

export async function openEpay(payment) {
  const halyk = await loadEpay();
  halyk.pay(payment);
}
