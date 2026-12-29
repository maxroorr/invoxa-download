package com.nexorallc.invoxa;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** Opens WhatsApp (or WhatsApp Business) with the bill files attached; the user picks the customer and presses Send. */
@CapacitorPlugin(name = "WaShare")
public class WaSharePlugin extends Plugin {

    private boolean installed(String pkg) {
        try { getContext().getPackageManager().getPackageInfo(pkg, 0); return true; } catch (Exception e) { return false; }
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            JSArray files = call.getArray("files");
            if (files == null || files.length() == 0) { call.reject("No Files To Send"); return; }
            File dir = new File(getContext().getCacheDir(), "whatsapp");
            dir.mkdirs();
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
            ArrayList<Uri> uris = new ArrayList<>();
            boolean images = false, docs = false;
            for (int i = 0; i < files.length(); i++) {
                JSONObject o = files.getJSONObject(i);
                File f = new File(dir, new File(o.getString("name")).getName());
                try (FileOutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(o.getString("data"), Base64.DEFAULT)); }
                uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f));
                if (o.getString("type").startsWith("image/")) images = true; else docs = true;
            }
            Intent in = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
            in.setType(images && docs ? "*/*" : images ? "image/png" : "application/pdf");
            if (uris.size() > 1) in.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris); else in.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            in.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
            ClipData clip = ClipData.newRawUri("", uris.get(0));
            for (int i = 1; i < uris.size(); i++) clip.addItem(new ClipData.Item(uris.get(i)));
            in.setClipData(clip);
            in.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            List<String> apps = new ArrayList<>();
            for (String p : new String[] { "com.whatsapp.w4b", "com.whatsapp" }) if (installed(p)) apps.add(p);
            Intent go;
            if (apps.isEmpty()) go = Intent.createChooser(in, "Send Bill");
            else {
                go = new Intent(in).setPackage(apps.get(0));
                if (apps.size() > 1) {
                    go = Intent.createChooser(go, "Send With");
                    go.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { new Intent(in).setPackage(apps.get(1)) });
                }
            }
            getActivity().startActivity(go);
            JSObject r = new JSObject();
            r.put("app", apps.isEmpty() ? "chooser" : String.join(",", apps));
            call.resolve(r);
        } catch (Exception e) { call.reject(e.getMessage() == null ? "WhatsApp Could Not Be Opened" : e.getMessage()); }
    }
}
