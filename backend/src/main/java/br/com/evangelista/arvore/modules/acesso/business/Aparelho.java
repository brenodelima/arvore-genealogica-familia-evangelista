package br.com.evangelista.arvore.modules.acesso.business;

import java.util.Locale;
import java.util.regex.Pattern;

/** Aparelho, sistema e navegador deduzidos do cabeçalho User-Agent. */
public record Aparelho(String dispositivo, String sistema, String navegador) {

    private static final Pattern ROBO = Pattern.compile(
            "bot\\b|bot/|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|curl/|wget/|python-");

    /** Buscadores e verificadores automáticos não contam como acesso. */
    public static boolean ehRobo(String userAgent) {
        return userAgent == null || userAgent.isBlank() || ROBO.matcher(userAgent.toLowerCase(Locale.ROOT)).find();
    }

    public static Aparelho de(String userAgent) {
        String ua = userAgent.toLowerCase(Locale.ROOT);
        boolean android = ua.contains("android");

        String dispositivo = ua.contains("ipad") || ua.contains("tablet") || (android && !ua.contains("mobile")) ? "Tablet"
                : ua.contains("mobi") || android ? "Celular"
                : "Computador";

        String sistema = android ? "Android"
                : ua.contains("iphone") || ua.contains("ipad") ? "iOS"
                : ua.contains("windows") ? "Windows"
                : ua.contains("mac os") ? "macOS"
                : ua.contains("linux") || ua.contains("cros") ? "Linux"
                : "Outro";

        // A ordem importa: Edge, Opera e Samsung também se anunciam como Chrome, e o Chrome como Safari
        String navegador = ua.contains("edg") ? "Edge"
                : ua.contains("opr/") || ua.contains("opera") ? "Opera"
                : ua.contains("samsungbrowser") ? "Samsung Internet"
                : ua.contains("firefox") || ua.contains("fxios") ? "Firefox"
                : ua.contains("chrome") || ua.contains("crios") ? "Chrome"
                : ua.contains("safari") ? "Safari"
                : "Outro";

        return new Aparelho(dispositivo, sistema, navegador);
    }
}
