package com.cituccs.sims.integration;

import com.cituccs.sims.AppApplication;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.WebApplicationType;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import javax.sql.DataSource;
import java.sql.Connection;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "CAMPUDINKS_TEST_PASSWORD", matches = ".+")
class LocalDatabaseSmokeTest {
    @TestConfiguration(proxyBeanMethods = false)
    static class LocalOnlyDataSource {
        @Bean
        @Primary
        DataSource dataSource() throws Exception {
            DriverManagerDataSource ds = new DriverManagerDataSource();
            ds.setDriverClassName("org.postgresql.Driver");
            ds.setUrl("jdbc:postgresql://127.0.0.1:5432/campudinks_test");
            ds.setUsername("campudinks_test_user");
            ds.setPassword(System.getenv("CAMPUDINKS_TEST_PASSWORD"));
            try (Connection c = ds.getConnection();
                    var st = c.createStatement();
                    var rs =
                            st.executeQuery(
                                    "SELECT current_database(), current_user,"
                                            + " host(inet_server_addr())")) {
                if (!rs.next()
                        || !"campudinks_test".equals(rs.getString(1))
                        || !"campudinks_test_user".equals(rs.getString(2))
                        || !"127.0.0.1".equals(rs.getString(3))) {
                    throw new IllegalStateException("Refusing non-test database");
                }
            }
            return ds;
        }
    }

    @Test
    void localSchemaAndSpringContextStart() throws Exception {
        try (ConfigurableApplicationContext ctx =
                new SpringApplicationBuilder(AppApplication.class, LocalOnlyDataSource.class)
                        .web(WebApplicationType.SERVLET)
                        .run(
                                "--spring.config.location=classpath:campudinks-integration.properties",
                                "--server.port=0",
                                "--spring.jpa.hibernate.ddl-auto=validate",
                                "--spring.sql.init.mode=never",
                                "--spring.mail.host=127.0.0.1",
                                "--spring.mail.port=1",
                                "--spring.mail.test-connection=false")) {
            try (Connection c = ctx.getBean(DataSource.class).getConnection();
                    var st = c.createStatement();
                    var rs =
                            st.executeQuery(
                                    "SELECT count(*) FROM public.courts WHERE court_name LIKE 'TEST"
                                            + " %'")) {
                assertTrue(rs.next());
                assertEquals(2, rs.getInt(1));
            }
        }
    }
}
