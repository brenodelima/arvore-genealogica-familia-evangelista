package br.com.evangelista.arvore;

import io.quarkus.runtime.Quarkus;
import io.quarkus.runtime.annotations.QuarkusMain;

@QuarkusMain
public class Aplicacao {

    public static void main(String... args) {
        // Alguns Windows (antivírus/políticas) bloqueiam sockets Unix, usados internamente pelo Java.
        // Apontar para uma pasta inexistente faz o Java usar a conexão local TCP, que sempre funciona.
        boolean windows = System.getProperty("os.name", "").toLowerCase().contains("win");
        if (windows && System.getProperty("jdk.net.unixdomain.tmpdir") == null) {
            System.setProperty("jdk.net.unixdomain.tmpdir", "C:\\arvore-sem-socket-unix");
        }
        Quarkus.run(args);
    }
}
