package com.amazoff.amazoff_backend;

import com.mongodb.client.MongoDatabase;
import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class AmazoffBackendApplicationTests {

    @Autowired
    MongoDatabase mongoDatabase;

    @Test
    void conectionTest(){
        Document pingResult = new Document("ping",1);

        Document resultado = mongoDatabase.runCommand(pingResult);
        assertEquals(1.0, resultado.getDouble("ok"));
    }

	@Test
	void contextLoads() {
	}

}
