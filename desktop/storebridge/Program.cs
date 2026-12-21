// INVOXA Store Bridge: a tiny helper that talks to the Microsoft Store for the Electron app.
// It runs inside the app's MSIX package (INVOXA, BASTION, Salvage), so it shares that app's Store identity.
//   StoreBridge.exe products            -> add-ons with localized prices
//   StoreBridge.exe licenses            -> add-ons this Windows account owns
//   StoreBridge.exe buy <StoreId> [hwnd] -> opens the Microsoft Store purchase dialog
//   StoreBridge.exe keys <ticket> <ticket> <user> -> Store ID keys for server-side verification
// Every command prints one JSON object to stdout (and to the file given by --out, if any).
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;
using Windows.Services.Store;

namespace StoreBridge;

internal static class Program
{
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();

    private static readonly string[] Kinds = { "Durable", "Subscription" };

    [STAThread]
    private static int Main(string[] args)
    {
        string? outFile = null;
        var list = new List<string>(args);
        // Job-file mode: an elevated app (e.g. Salvage) cannot pass arguments when it starts this helper
        // un-elevated through the shell, so it leaves them in %TEMP%\nexora-storebridge-job.json instead.
        if (list.Count == 0)
        {
            string job = Path.Combine(Path.GetTempPath(), "nexora-storebridge-job.json");
            try
            {
                if (File.Exists(job))
                {
                    using var doc = JsonDocument.Parse(File.ReadAllText(job));
                    File.Delete(job);
                    if (doc.RootElement.TryGetProperty("args", out var ja)) foreach (var x in ja.EnumerateArray()) list.Add(x.GetString() ?? "");
                    if (doc.RootElement.TryGetProperty("out", out var jo)) { list.Add("--out"); list.Add(jo.GetString() ?? ""); }
                }
            }
            catch { }
        }
        int oi = list.IndexOf("--out");
        if (oi >= 0 && oi + 1 < list.Count) { outFile = list[oi + 1]; list.RemoveRange(oi, 2); }
        object result;
        try { result = Run(list).GetAwaiter().GetResult(); }
        catch (Exception e) { result = new { ok = false, message = e.Message, hresult = e.HResult }; }
        string json = JsonSerializer.Serialize(result);
        Console.Out.Write(json);
        if (outFile != null) File.WriteAllText(outFile, json);
        return 0;
    }

    private static StoreContext Context(IntPtr hwnd)
    {
        var ctx = StoreContext.GetDefault();
        if (hwnd == IntPtr.Zero) hwnd = GetForegroundWindow();
        if (hwnd != IntPtr.Zero) WinRT.Interop.InitializeWithWindow.Initialize(ctx, hwnd);
        return ctx;
    }

    private static async Task<object> Run(List<string> a)
    {
        string cmd = a.Count > 0 ? a[0].ToLowerInvariant() : "licenses";
        IntPtr hwnd = IntPtr.Zero;
        if (cmd == "buy" && a.Count > 2 && long.TryParse(a[2], out long h)) hwnd = new IntPtr(h);
        var ctx = Context(hwnd);
        switch (cmd)
        {
            case "products":
            {
                var r = await ctx.GetAssociatedStoreProductsAsync(Kinds);
                if (r.ExtendedError != null) return Err(r.ExtendedError);
                var items = r.Products.Values.Select(p => new
                {
                    store_id = p.StoreId,
                    token = p.InAppOfferToken,
                    kind = p.ProductKind,
                    title = p.Title,
                    price = p.Price?.FormattedPrice,
                    base_price = p.Price?.FormattedBasePrice,
                    recurrence = p.Price?.FormattedRecurrencePrice,
                    currency = p.Price?.CurrencyCode,
                    owned = p.IsInUserCollection,
                }).ToList();
                return new { ok = true, items };
            }
            case "licenses":
            {
                var lic = await ctx.GetAppLicenseAsync();
                var items = lic.AddOnLicenses.Values.Select(l => new
                {
                    store_id = l.SkuStoreId.Length >= 12 ? l.SkuStoreId[..12] : l.SkuStoreId,
                    sku = l.SkuStoreId,
                    token = l.InAppOfferToken,
                    active = l.IsActive,
                    expires = l.ExpirationDate.UtcDateTime.Year >= 9000 ? null : l.ExpirationDate.UtcDateTime.ToString("o"),
                }).ToList();
                return new { ok = true, app_active = lic.IsActive, items };
            }
            case "keys":
            {
                // keys <collectionsTicket> <purchaseTicket> <userRef>
                if (a.Count < 4) return new { ok = false, message = "Missing Tickets" };
                string col = await ctx.GetCustomerCollectionsIdAsync(a[1], a[3]);
                string pur = await ctx.GetCustomerPurchaseIdAsync(a[2], a[3]);
                if (string.IsNullOrEmpty(col) && string.IsNullOrEmpty(pur))
                    return new { ok = false, message = "Sign In To The Microsoft Store App With The Account You Used To Buy, Then Try Again" };
                return new { ok = true, collections_key = col ?? "", purchase_key = pur ?? "" };
            }
            case "buy":
            {
                if (a.Count < 2) return new { ok = false, message = "Missing Store ID" };
                var r = await ctx.RequestPurchaseAsync(a[1]);
                if (r.ExtendedError != null && r.Status != StorePurchaseStatus.Succeeded && r.Status != StorePurchaseStatus.AlreadyPurchased)
                    return new { ok = false, status = r.Status.ToString(), message = r.ExtendedError.Message, hresult = r.ExtendedError.HResult };
                return new { ok = true, status = r.Status.ToString() };
            }
            default:
                return new { ok = false, message = "Unknown Command " + cmd };
        }
    }

    private static object Err(Exception e) => new { ok = false, message = e.Message, hresult = e.HResult };
}
