//! Lingua API server binary entry point.
//!
//! Thin by design: configuration, logging and the async runtime are set up
//! here, then [`lingua_app::run`] owns everything testable.

use anyhow::Context as _;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let _ = dotenvy::dotenv();
    lingua_app::init_tracing();
    let config = lingua_app::Config::from_env().context("invalid configuration")?;
    lingua_app::run(config).await
}
