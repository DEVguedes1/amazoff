package com.amazoff.amazoff_backend.cart;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/carrinhos/{clienteId}")
public class CartController {
    private final CartService service;

    public CartController(CartService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<CartService.Snapshot> find(@PathVariable String clienteId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.find(clienteId));
    }

    @PutMapping
    public CartService.Snapshot replace(@PathVariable String clienteId, @RequestBody CartService.Update update) {
        return service.replace(clienteId, update);
    }
}
