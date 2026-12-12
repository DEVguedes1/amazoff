package com.amazoff.amazoff_backend.cart;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/carrinhos/{clienteId}")
public class CartController {
    private final CartService servico;

    public CartController(CartService servico) {
        this.servico = servico;
    }

    @GetMapping
    public ResponseEntity<CartService.Snapshot> buscar(@PathVariable String clienteId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(servico.buscar(clienteId));
    }

    @PutMapping
    public CartService.Snapshot substituir(@PathVariable String clienteId, @RequestBody CartService.Update atualizacao) {
        return servico.substituir(clienteId, atualizacao);
    }
}
